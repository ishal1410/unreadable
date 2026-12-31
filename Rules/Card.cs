namespace Unreadable;

/// <summary>The card after a run: its last word, what he got of you, and which habit gave you away.</summary>
public class Card(Run run)
{
    public const int UnreadFrom = 2000;

    public const int UnreadableFrom = 2600;

    /// <summary>Whoever is late more often than that can't choose in time yet, so a habit would say nothing.</summary>
    private const int LateAtMost = 4;

    private const int HabitsAtMost = 2;

    /// <summary>
    /// In every run he looks for 37 habits: eight kinds with three moves each, eleven patterns, twice and rhythm.
    /// Whoever looks for 37 things soon finds one by luck, so each has to be 37 times rarer than 1 in 20.
    /// </summary>
    private const double ConfirmedBelow = 0.05 / 37;

    /// <summary>If luck would avoid a move so rarely, it is you who leaves it out.</summary>
    private const double LeftOutBelow = 0.001;

    /// <summary>There are three moves and three places, so luck alone is right one time in three.</summary>
    private const double OneInThree = 1.0 / 3, OneInTwo = 1.0 / 2;

    /// <summary>He looks back so many shots to find one you repeat.</summary>
    private const int LongestPattern = 12;

    /// <summary>What counts as a move. Late and near don't.</summary>
    private static readonly Deed[] ThreeMoves = [Deed.On, Deed.Stop, Deed.Back];

    private static readonly string[] Numbers =
        ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

    /// <summary>How often you could have been late. The test shots don't count.</summary>
    private readonly int _shotsThatCount = run.Shots.Count(shot => !shot.Test);

    /// <summary>What he found, the least likely by luck first. Equals stay in the order in which he looks.</summary>
    private readonly Finding[] _found =
        [.. LookForHabits(run.Shots).Where(finding => finding.IsNoted).OrderBy(finding => finding.Luck)];

    public string Word => Points switch
    {
        < UnreadFrom => "READ",
        < UnreadableFrom => "UNREAD",
        _ => "UNREADABLE"
    };

    public int Points { get; } = run.Points;

    /// <summary>The pictures he took after the test shots.</summary>
    public int Taken { get; } = run.Shots.Count(shot => shot is { Test: false, Fired: true });

    /// <summary>Those of them that have you.</summary>
    public int Sharp { get; } = run.Shots.Count(IsRead);

    /// <summary>How often you moved too late, without the test shots.</summary>
    public int Late { get; } = run.Shots.Count(shot => shot is { Test: false, Late: true });

    /// <summary>What beats luck. Only this is called confirmed.</summary>
    public IReadOnlyList<Habit> Habits =>
        [.. _found.Where(finding => finding.Luck < ConfirmedBelow).Take(HabitsAtMost).Select(finding => finding.Habit)];

    /// <summary>The best he has if nothing beats luck.</summary>
    public Habit? Hunch => Habits.Count == 0 ? _found.FirstOrDefault()?.Habit : null;

    /// <summary>One about his pictures, one about your habit, and one about next time.</summary>
    public string[] Sentences => [AboutPictures(), .. AboutYou()];

    /// <summary>A test shot is no READ, even if you are in the picture.</summary>
    private static bool IsRead(Shot shot) => shot is { Test: false, Hit: true };

    private static bool IsMove(Shot shot) => ThreeMoves.Contains(shot.Did);

    /// <summary>
    /// Everything he looks for, one row for one kind: which cases count, what makes a case a yes, and how likely luck
    /// alone makes it one.
    /// </summary>
    private static Finding[] LookForHabits(IReadOnlyList<Shot> shots)
    {
        Shot[] moves = [.. shots.Where(IsMove)];
        var heard = shots.Where(shot => shot.RhythmLedTo != null);

        Finding[] never =
        [
            .. ThreeMoves.Select(move => Count("never", moves.Select(shot => shot.Did != move), 2 * OneInThree, move))
        ];

        // Luck makes every move equally often. If you leave one out, there are only two.
        var eachMove = never.Any(finding => finding.Luck < LeftOutBelow) ? OneInTwo : OneInThree;

        // So often two of your moves are the same if luck decides which comes when. Without a move it is one in three.
        var sameMove = Math.Max(OneInThree, ThreeMoves.Sum(move => Share(move) * Share(move)));

        return
        [
            .. never,
            // Measured against your own share, what you mostly do would never be a habit.
            Most("mostly", moves) with { Chance = eachMove },
            Most("moving", moves.Where(shot => shot.Moving)),
            Most("still", moves.Where(shot => !shot.Moving)),
            Most("afterhit", After(IsRead)),
            Most("afteron", After(before => before.Did == Deed.On && !IsRead(before))),
            Most("afterstop", After(before => before.Did == Deed.Stop && !IsRead(before))),
            Most("afterback", After(before => before.Did == Deed.Back && !IsRead(before))),
            Count("twice", Same(1).Select(same => !same), 1 - sameMove),
            .. Enumerable.Sequence(2, LongestPattern, 1).Select(ago => Count($"every{ago}", Same(ago), sameMove)),
            Count("rhythm", heard.Select(shot => shot.Where == shot.RhythmLedTo), sameMove)
        ];

        // Somebody can get through a whole run without a move. Then every share is 0.
        double Share(Deed move) => moves.Count(shot => shot.Did == move) / Math.Max(1.0, moves.Length);

        IEnumerable<Shot> After(Func<Shot, bool> likeThis) =>
            shots.Where((shot, number) => number > 0 && likeThis(shots[number - 1]) && IsMove(shot));

        // Late and near are no move, so they are never the same one.
        IEnumerable<bool> Same(int ago) =>
            shots.Skip(ago).Zip(shots, (shot, before) => IsMove(shot) && shot.Did == before.Did);

        Finding Most(string kind, IEnumerable<Shot> cases)
        {
            Shot[] here = [.. cases];

            // Of two equal ones the first counts: on before stop, stop before back.
            var (top, low) = (ThreeMoves.MaxBy(HowOften), ThreeMoves.MinBy(HowOften));

            // What you do a lot anyway you also do a lot here. Only more than that is a habit.
            return Count(kind, here.Select(shot => shot.Did == top), Math.Max(eachMove, Share(top)), top, low);

            int HowOften(Deed move) => here.Count(shot => shot.Did == move);
        }

        static Finding Count(string kind, IEnumerable<bool> cases, double chance, Deed? top = null, Deed? low = null)
        {
            bool[] all = [.. cases];

            // The three moves have the same numbers as the three places.
            return new Finding(new Habit(kind, (Place?)top, (Place?)low, all.Count(yes => yes), all.Length), chance);
        }
    }

    private string AboutPictures()
    {
        var byLuck = Math.Round(Taken * OneInThree);
        var sharp = $"{Sharp} of {Taken} pictures of you {(Sharp == 1 ? "is" : "are")} sharp.";
        return Sharp > byLuck ? $"{sharp} Luck would get {byLuck}." : $"{sharp} You had him guessing.";
    }

    /// <summary>What gave you away, and what to do about it.</summary>
    private string[] AboutYou()
    {
        // With so many points it can't have given you away.
        var verdict = Word == "UNREADABLE" ? "He missed this" : "Confirmed";

        return this switch
        {
            { Late: > LateAtMost } =>
                [
                    $"You moved too late. {Late} of {_shotsThatCount} times.",
                    "Next time: make up your mind before he warns you."
                ],
            { Habits: [var habit, ..] } => [$"{verdict}: {InWords(habit).Says}", $"Next time: {InWords(habit).Next}."],
            { Hunch: { } hunch } => [$"His hunch: {InWords(hunch).Says}", "Prove him wrong."],
            _ => ["No habit he could name.", "The less he expects it, the more it pays."]
        };
    }

    /// <summary>One row for one kind again: what you did, how often, and what to do next time.</summary>
    private static (string Says, string Next) InWords(Habit habit)
    {
        // Never and twice count how often you didn't, and the card says how often you did.
        var others = habit.Of - habit.Count;
        var never = others == 0 ? "never" : "hardly ever";
        var mostly = others == 0 ? "always" : "mostly";

        var (says, times, next) = habit.Kind switch
        {
            "never" => ($"you {never} {Did()}", others, Do(habit.Top)),
            "mostly" => ($"you {mostly} {Did()}", habit.Count, Do(habit.Low)),
            "moving" => ($"while running, you {Did()}", habit.Count, Do(habit.Low)),
            "still" => ($"standing still, you {Did(stop: "stayed")}", habit.Count, Do(habit.Low)),
            "afterhit" => ($"once he had you, you {Did()}", habit.Count, Do(habit.Low)),
            "afteron" => ($"after running on, you {Did(on: "ran on again")}", habit.Count, Do(habit.Low)),
            "afterstop" => ($"after a stop, you {Did(stop: "stopped again")}", habit.Count, Do(habit.Low)),
            "afterback" => ($"after turning back, you {Did(back: "turned again")}", habit.Count, Do(habit.Low)),
            "twice" => ($"you {never} did the same thing twice", others, "do it twice"),
            "rhythm" => ("you ran like clockwork", habit.Count, "lose the rhythm"),
            _ => ($"you did the same as {Ago()} shots before", habit.Count, "break the pattern")
        };
        return ($"{says}. {times} of {habit.Of}.", next);

        string Did(string on = "ran on", string stop = "stopped", string back = "turned back") => habit.Top switch
        {
            Place.On => on,
            Place.Stop => stop,
            _ => back
        };

        string Ago() => Numbers[int.Parse(habit.Kind["every".Length..])];
    }

    private static string Do(Place? move) => move switch
    {
        Place.On => "run on",
        Place.Stop => "stop",
        _ => "turn back"
    };

    /// <summary>A habit you may have, and how likely luck alone makes a case a yes.</summary>
    private record Finding(Habit Habit, double Chance)
    {
        /// <summary>In fewer cases than that anything can happen.</summary>
        private const int FewestCases = 5;

        /// <summary>So much of the cases has to be a yes, and more if luck makes most of them one anyway.</summary>
        private const double Least = 0.5, LeastIfLikely = 0.85, Likely = 0.6;

        public bool IsNoted =>
            Habit.Of >= FewestCases && Habit.Count >= Habit.Of * (Chance > Likely ? LeastIfLikely : Least);

        /// <summary>How likely luck alone gets so many yes, or even more.</summary>
        public float Luck
        {
            get
            {
                var luck = 0.0;

                // In how many orders so many yes can come. If every case is one, there is only one order.
                var orders = 1.0;
                for (var yes = Habit.Of; yes >= Habit.Count; yes--)
                {
                    luck += orders * Math.Pow(Chance, yes) * Math.Pow(1 - Chance, Habit.Of - yes);
                    orders = orders * yes / (Habit.Of - yes + 1);
                }

                // 4 of 5 and 5 of 7 can be equally likely, but a double rounds them differently in the last digits.
                // A float has no room for those.
                return (float)luck;
            }
        }
    }
}

/// <summary>
/// Something you did Count times out of Of. Top is the move it is about, Low the one you made least in these cases.
/// Never and twice count how often you didn't.
/// </summary>
public record Habit(string Kind, Place? Top, Place? Low, int Count, int Of);
