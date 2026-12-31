using System.Text.RegularExpressions;

namespace Unreadable;

/// <summary>
/// Counts again what the sentences of a card say about a run. It shares no code with Card and has the card's numbers
/// typed once more, because whoever asks the card for them repeats its mistakes.
/// </summary>
internal class SecondCount
{
    private const int UnreadableFrom = 2600;

    /// <summary>Whoever is late more often hears about that and of no habit.</summary>
    private const int LateAtMost = 4;

    /// <summary>With fewer cases he names nothing.</summary>
    private const int CasesAtLeast = 5;

    /// <summary>So many of the cases have to be a yes, and more of them where a yes is likely anyway.</summary>
    private const double Half = 0.5, NearlyAll = 0.85, LikelyAnyway = 0.6;

    /// <summary>He looks for 37 habits in every run, so each has to be 37 times rarer than 1 in 20.</summary>
    private const double BeatsLuck = 0.05 / 37;

    /// <summary>If luck explains it this badly that a move never came, only the two others are left to luck.</summary>
    private const double SurelyNever = 0.001;

    internal static readonly Deed[] Moves = [Deed.On, Deed.Stop, Deed.Back];

    internal static readonly string[] Numbers =
        ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

    /// <summary>What a sentence says about a habit, one row for one kind.</summary>
    private static readonly (string Kind, string Says)[] Kinds =
    [
        ("never", "you (?<often>never|hardly ever) (?<move>ran on|stopped|turned back)"),
        ("mostly", "you (?<often>always|mostly) (?<move>ran on|stopped|turned back)"),
        ("moving", "while running, you (?<move>ran on|stopped|turned back)"),
        ("still", "standing still, you (?<move>ran on|stayed|turned back)"),
        ("afterhit", "once he had you, you (?<move>ran on|stopped|turned back)"),
        ("afteron", "after running on, you (?<move>ran on again|stopped|turned back)"),
        ("afterstop", "after a stop, you (?<move>ran on|stopped again|turned back)"),
        ("afterback", "after turning back, you (?<move>ran on|stopped|turned again)"),
        ("twice", "you (?<often>never|hardly ever) did the same thing twice"),
        ("every", $"you did the same as (?<shots>{string.Join('|', Numbers)}) shots before"),
        ("rhythm", "you ran like clockwork")
    ];

    /// <summary>All 37 habits he looks for, in his order.</summary>
    private static readonly Named[] All =
    [
        .. from kind in Kinds.Take(8) from move in Moves select new Named(kind.Kind, move),
        new("twice"),
        .. from shots in Enumerable.Range(2, Numbers.Length) select new Named("every", ShotsBefore: shots),
        new("rhythm")
    ];

    private readonly IReadOnlyList<Shot> _shots;
    private readonly IReadOnlyList<Place?> _rhythm;
    private readonly int[] _all, _moves;
    private readonly double _oneMove, _sameMove;

    private SecondCount(Run run, IReadOnlyList<Place?> rhythm)
    {
        Run = run;
        _shots = run.Shots;
        _rhythm = rhythm;
        _all = [.. Enumerable.Range(0, _shots.Count)];
        _moves = [.. _all.Where(shot => Moves.Contains(_shots[shot].Did))];

        var never = Moves.Any(move =>
            Luck(_moves.Count(shot => _shots[shot].Did != move), _moves.Length, 2.0 / 3) < SurelyNever);
        _oneMove = never ? 1.0 / 2 : 1.0 / 3;
        _sameMove = Math.Max(1.0 / 3, Moves.Sum(move => Share(move) * Share(move)));
    }

    public Run Run { get; }

    /// <summary>How often you ended where the rhythm of your keys led, and of how many shots.</summary>
    public (int Yes, int Of) Rhythm => (Count(new Named("rhythm")).Yes, Count(new Named("rhythm")).Of);

    /// <summary>
    /// Plays a run to its end and watches the hands on the way, because a run doesn't tell what they did.
    /// </summary>
    public static SecondCount Watch(Func<Run, IEnumerable<int>> hands)
    {
        var run = new Run();
        var presses = new List<(double At, int Key)> { (0, 0) };
        var rhythm = new List<Place?>();
        var now = 0.0;
        foreach (var key in hands(run).TakeWhile(_ => !run.Over))
        {
            now += 1.0 / 120;
            if (key != presses[^1].Key) presses.Add((now, key));
            if (run.Step(key) == Happened.Warning) rhythm.Add(WhereRhythmLeads(presses, now, run));
        }
        return new SecondCount(run, rhythm);
    }

    /// <summary>
    /// The second reading of the rhythm, written from the words of the rules without a look at Reader:
    /// where you end if your hands go on as they did after the press that was most like the one now.
    /// </summary>
    private static Place? WhereRhythmLeads(List<(double At, int Key)> presses, double now, Run run)
    {
        var last = presses.Count - 1;
        var (since, key) = presses[last];
        var like = 0;
        var smallest = double.MaxValue;
        for (var press = last - 1; press >= Math.Max(1, last - 12); press--)
        {
            if (presses[press].Key != key) continue;

            var difference = 0.0;
            for (var back = 1; back <= 3; back++)
                difference += press - back > 0 ? Math.Abs(Held(last - back) - Held(press - back)) : 0.9;
            difference += Math.Max(0, now - since - Held(press));
            if (difference < smallest) (smallest, like) = (difference, press);
        }
        if (like == 0) return null;

        var far = LetLegsGoOn(presses, now, run, since - presses[like].At) * run.Direction;
        var (stop, on) = key == 0 ? (-128, 128) : (80, 290);
        return far >= on ? Place.On : far >= stop ? Place.Stop : Place.Back;

        double Held(int press) => presses[press + 1].At - presses[press].At;
    }

    /// <summary>
    /// How far the legs get until the shot, if the hands do what they did whole rounds earlier.
    /// The numbers of the legs are typed once more, so that a mistake in Run doesn't repeat itself here.
    /// </summary>
    private static double LetLegsGoOn(List<(double At, int Key)> presses, double now, Run run, double round)
    {
        var (x, speed) = (0.0, run.Speed);
        for (var ahead = 0.0; ahead < Run.WarningToShot; ahead += 1.0 / 60)
        {
            var then = now + ahead;
            while (then > now) then -= round;
            var down = presses.FindLast(press => press.At <= then).Key;
            var most = (down == 0 ? 2200 : 28_000) / 60.0;
            speed = Math.Clamp(down * Run.TopSpeed, speed - most, speed + most);
            x += speed / 60;
        }
        return x;
    }

    /// <summary>What is wrong with sentence 1.</summary>
    public string[] Pictures(string sentence)
    {
        var said = Regex.Match(sentence,
            @"^(\d+) of (\d+) pictures of you (is|are) sharp\. (You had him guessing|Luck would get \d+)\.$");
        if (!said.Success) return [$"can't be taken apart: \"{sentence}\""];

        var taken = _shots.Count(shot => shot is { Test: false, Fired: true });
        var sharp = _shots.Count(shot => shot is { Test: false, Hit: true });
        var luck = (int)Math.Round(taken / 3.0);
        return Compare(
            ("sharp", said.Groups[1].Value, $"{sharp}"),
            ("taken", said.Groups[2].Value, $"{taken}"),
            ("is or are", said.Groups[3].Value, sharp == 1 ? "is" : "are"),
            ("luck", said.Groups[4].Value, sharp > luck ? $"Luck would get {luck}" : "You had him guessing"));
    }

    /// <summary>What is wrong with sentence 2.</summary>
    public string[] Habit(string sentence)
    {
        var late = _shots.Count(shot => shot is { Test: false, Late: true });
        var saidLate = Regex.Match(sentence, @"^You moved too late\. (\d+) of (\d+) times\.$");
        if (saidLate.Success || late > LateAtMost)
        {
            return Compare(
                ("says you were too late", saidLate.Success, late > LateAtMost),
                ("late", saidLate.Groups[1].Value, $"{late}"),
                ("of", saidLate.Groups[2].Value, $"{_shots.Count(shot => !shot.Test)}"));
        }

        if (sentence == "No habit he could name.")
            return Compare(("habits he could name", 0, All.Count(each => Count(each).Noted)));

        if (TakeApart(sentence) is not var (habit, said)) return [$"can't be taken apart: \"{sentence}\""];

        var counted = Count(habit);
        var yes = habit.Kind is "never" or "twice" ? counted.Of - counted.Yes : counted.Yes;
        var often = habit.Kind switch
        {
            "never" or "twice" => yes == 0 ? "never" : "hardly ever",
            "mostly" => yes == counted.Of ? "always" : "mostly",
            _ => ""
        };
        var called = Run.Points >= UnreadableFrom ? "He missed this" : "Confirmed";
        return Compare(
            ("called", said["called"].Value, counted.Luck < BeatsLuck ? called : "His hunch"),
            ("often", said["often"].Value, often),
            ("count", said["count"].Value, $"{yes}"),
            ("of", said["of"].Value, $"{counted.Of}"),
            ("may be named", true, counted.Noted),
            ("others that luck explains less", 0, All.Count(other => Count(other) is { Noted: true } found
                && found.Luck < counted.Luck * 0.999999)));
    }

    /// <summary>What is wrong with sentence 3, going by what sentence 2 says.</summary>
    public string[] NextTime(string sentence, string second)
    {
        var expected = second switch
        {
            _ when second.StartsWith("You moved too late.") => "Next time: make up your mind before he warns you.",
            _ when second.StartsWith("No habit") => "The less he expects it, the more it pays.",
            _ when second.StartsWith("His hunch:") => "Prove him wrong.",
            _ when TakeApart(second) is var (habit, _) => $"Next time: {Instead(habit)}.",
            _ => "nothing, because sentence 2 can't be taken apart"
        };
        return Compare(("sentence 3", sentence, expected));
    }

    private string Instead(Named habit) => habit.Kind switch
    {
        "never" => Do(habit.Move),
        "twice" => "do it twice",
        "every" => "break the pattern",
        "rhythm" => "lose the rhythm",
        _ => Do(Count(habit).Rarest)
    };

    private static string Do(Deed? move) => move switch
    {
        Deed.On => "run on",
        Deed.Stop => "stop",
        _ => "turn back"
    };

    /// <summary>Finds the habit a sentence names, and its other words. Null if the card has no such sentence.</summary>
    private static (Named Habit, GroupCollection Words)? TakeApart(string sentence)
    {
        foreach (var (kind, says) in Kinds)
        {
            var said = Regex.Match(sentence,
                $@"^(?<called>Confirmed|He missed this|His hunch): {says}\. (?<count>\d+) of (?<of>\d+)\.$");
            if (!said.Success) continue;

            Deed? move = said.Groups["move"].Value.Split(' ')[0] switch
            {
                "ran" => Deed.On,
                "stopped" or "stayed" => Deed.Stop,
                "turned" => Deed.Back,
                _ => null
            };
            return (new Named(kind, move, Array.IndexOf(Numbers, said.Groups["shots"].Value) + 2), said.Groups);
        }
        return null;
    }

    /// <summary>
    /// Counts one habit in the shots. One row for one kind: which shots it is about, which of them are a yes,
    /// and how likely luck alone brings a yes.
    /// </summary>
    private (int Yes, int Of, double Luck, bool Noted, Deed Rarest) Count(Named habit)
    {
        var here = Math.Max(_oneMove, Share(habit.Move));
        (IEnumerable<int> About, Func<int, bool> Yes, double Chance) row = habit.Kind switch
        {
            "never" => (_moves, shot => !Did(shot), 2.0 / 3),
            "mostly" => (_moves, Did, _oneMove),
            "moving" => (_moves.Where(shot => _shots[shot].Moving), Did, here),
            "still" => (_moves.Where(shot => !_shots[shot].Moving), Did, here),
            "afterhit" => (_moves.Where(shot => shot > 0 && IsRead(shot - 1)), Did, here),
            "afteron" => (_moves.Where(shot => IsAfter(Deed.On, shot)), Did, here),
            "afterstop" => (_moves.Where(shot => IsAfter(Deed.Stop, shot)), Did, here),
            "afterback" => (_moves.Where(shot => IsAfter(Deed.Back, shot)), Did, here),
            "twice" => (_all.Skip(1), shot => !IsSame(shot, shot - 1), 1 - _sameMove),
            "every" => (_all.Skip(habit.ShotsBefore), shot => IsSame(shot, shot - habit.ShotsBefore), _sameMove),
            "rhythm" => (_all.Where(shot => _rhythm[shot] != null),
                shot => _shots[shot].Where == _rhythm[shot], _sameMove),
            _ => throw new ArgumentException($"No such kind: {habit.Kind}")
        };

        var about = row.About.ToArray();
        var yes = about.Count(row.Yes);
        var enough = about.Length >= CasesAtLeast
            && yes >= (row.Chance > LikelyAnyway ? NearlyAll : Half) * about.Length;
        var isOneOfThree = habit.Move != null && habit.Kind != "never";
        var noted = enough && (!isOneOfThree || habit.Move == Moves.MaxBy(HowOften));
        return (yes, about.Length, Luck(yes, about.Length, row.Chance), noted, Moves.MinBy(HowOften));

        bool Did(int shot) => _shots[shot].Did == habit.Move;
        int HowOften(Deed move) => about.Count(shot => _shots[shot].Did == move);
    }

    /// <summary>In a test shot he can't read you.</summary>
    private bool IsRead(int shot) => _shots[shot] is { Test: false, Hit: true };

    private bool IsAfter(Deed move, int shot) => shot > 0 && _shots[shot - 1].Did == move && !IsRead(shot - 1);

    /// <summary>Late and near are no move, so they are never the same one.</summary>
    private bool IsSame(int shot, int other) =>
        Moves.Contains(_shots[shot].Did) && _shots[shot].Did == _shots[other].Did;

    /// <summary>Somebody who makes no move at all has no share of any.</summary>
    private double Share(Deed? move) =>
        (double)_moves.Count(shot => _shots[shot].Did == move) / Math.Max(1, _moves.Length);

    /// <summary>How likely luck alone brings so many yes or more, if each comes with this chance.</summary>
    private static double Luck(int yes, int of, double chance)
    {
        var luck = 0.0;
        var ways = 1.0;
        for (var count = 0; count <= of; count++)
        {
            if (count >= yes) luck += ways * Math.Pow(chance, count) * Math.Pow(1 - chance, of - count);
            ways = ways * (of - count) / (count + 1);
        }
        return luck;
    }

    /// <summary>What differs, as one line each.</summary>
    public static string[] Compare(params (string What, object? Came, object? Expected)[] values) =>
        [.. from value in values
            where !Equals(value.Came, value.Expected)
            select $"{value.What}: {value.Came ?? "nothing"} instead of {value.Expected ?? "nothing"}"];

    /// <summary>A habit as a sentence names it.</summary>
    private record Named(string Kind, Deed? Move = null, int ShotsBefore = 0);
}
