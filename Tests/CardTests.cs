using System.Text.Json;

namespace Unreadable;

/// <summary>
/// The card after a run, first compared with the forty recorded cards. Then eighteen players with different habits get
/// theirs, and SecondCount counts in their shots whether every sentence is true.
/// </summary>
public class CardTests
{
    internal const string PicksAtRandom = "picks at random", TwoKeys = "two keys, 1.1 s and 1.4 s";

    /// <summary>So many runs everybody plays, always with the same dice.</summary>
    private const int RunsEach = 40;

    /// <summary>
    /// Which run, which of its three sentences, and what it has to say. Runs count from 0 as in the file.
    /// </summary>
    private static readonly (int Run, int Sentence, string Says)[] Recorded =
    [
        (0, 1, "1 of 6 pictures of you is sharp. You had him guessing."),
        (0, 2, "His hunch: after turning back, you stopped. 7 of 9."),
        (1, 2, "His hunch: after turning back, you stopped. 7 of 10."),
        (2, 2, "His hunch: you did the same as three shots before. 15 of 30."),
        (3, 2, "His hunch: you did the same as three shots before. 15 of 30."),
        (4, 2, "His hunch: after running on, you turned back. 5 of 10."),
        (5, 2, "His hunch: you did the same as two shots before. 18 of 31."),
        (6, 2, "His hunch: you did the same as eleven shots before. 13 of 22."),
        (7, 2, "His hunch: you did the same as nine shots before. 13 of 24."),
        (8, 2, "His hunch: after a stop, you turned back. 5 of 9."),
        (9, 2, "His hunch: standing still, you turned back. 5 of 9."),
        (10, 2, "His hunch: you did the same as ten shots before. 12 of 23."),
        (11, 2, "No habit he could name."),
        (12, 2, "You moved too late. 5 of 28 times."),
        (13, 2, "His hunch: you hardly ever turned back. 3 of 28."),
        (14, 2, "His hunch: you mostly stopped. 15 of 30."),
        (15, 2, "His hunch: standing still, you turned back. 6 of 8."),
        (16, 2, "His hunch: you did the same as four shots before. 15 of 29."),
        (17, 2, "His hunch: after a stop, you ran on. 3 of 5."),
        (18, 2, "His hunch: after running on, you turned back. 5 of 7."),
        (19, 2, "His hunch: while running, you turned back. 9 of 16."),
        (20, 2, "His hunch: you ran like clockwork. 17 of 31."),
        (21, 2, "His hunch: after turning back, you turned again. 3 of 5."),
        (22, 2, "His hunch: you mostly ran on. 14 of 28."),
        (23, 1, "0 of 6 pictures of you are sharp. You had him guessing."),
        (23, 2, "His hunch: after running on, you stopped. 5 of 9."),
        (24, 2, "His hunch: you mostly turned back. 15 of 30."),
        (25, 2, "His hunch: you hardly ever did the same thing twice. 4 of 32."),
        (26, 2, "Confirmed: you always stopped. 33 of 33."),
        (26, 3, "Next time: run on."),
        (27, 2, "Confirmed: you always ran on. 33 of 33."),
        (27, 3, "Next time: stop."),
        (28, 2, "Confirmed: you always stopped. 33 of 33."),
        (29, 2, "Confirmed: you always turned back. 33 of 33."),
        (30, 2, "Confirmed: you did the same as six shots before. 27 of 27."),
        (30, 3, "Next time: break the pattern."),
        (31, 2, "Confirmed: you did the same as seven shots before. 26 of 26."),
        (32, 2, "Confirmed: you never stopped. 0 of 33."),
        (32, 3, "Next time: stop."),
        (33, 2, "Confirmed: you never did the same thing twice. 0 of 32."),
        (33, 3, "Next time: do it twice."),
        (34, 1, "7 of 15 pictures of you are sharp. Luck would get 5."),
        (34, 2, "His hunch: once he had you, you turned back. 6 of 6."),
        (35, 2, "You moved too late. 7 of 28 times."),
        (36, 2, "His hunch: you mostly ran on. 19 of 33."),
        (37, 2, "His hunch: standing still, you stayed. 8 of 11."),
        (38, 2, "His hunch: you did the same as nine shots before. 14 of 24."),
        (39, 2, "His hunch: standing still, you stayed. 6 of 10.")
    ];

    private static readonly Deed[] Pattern = [Deed.Stop, Deed.Stop, Deed.On, Deed.Stop, Deed.On, Deed.On];

    /// <summary>
    /// Who plays. Those from the tenth on are here for what the others never show: a word, a line about next time,
    /// a single exception, or a sentence that hangs on a small part of a rule.
    /// </summary>
    internal static readonly Dictionary<string, Hands> Players = new()
    {
        [PicksAtRandom] = Decides((_, dice) => Any(dice)),
        ["never does the same twice"] = Decides((run, dice) => Any(dice, but: Last(run)?.Did)),
        ["only runs on and turns back"] = Decides((_, dice) => Any(dice, but: Deed.Stop)),
        ["always runs on"] = Decides((_, _) => Deed.On),
        ["runs on in 8 of 10"] = Decides((_, dice) => dice.Next(10) < 8 ? Deed.On : Any(dice, but: Deed.On)),
        ["stop, stop, on, stop, on, on"] = Decides((run, _) => Pattern[run.Shots.Count % Pattern.Length]),
        ["after a stop back, after a turn stop"] = Decides((run, dice) => Last(run)?.Did switch
        {
            Deed.Stop => Deed.Back,
            Deed.Back => Deed.Stop,
            _ => Any(dice)
        }),
        ["moves after 0.62 s"] = Decides((_, dice) => Any(dice), soonest: 0.62, latest: 0.62),
        [TwoKeys] = Beats(spread: 0.03, (-1, 1.1), (1, 1.4)),
        ["runs on in all shots but one"] = Decides((run, _) => run.Shots.Count == 20 ? Deed.Stop : Deed.On),
        ["stops while running"] = Decides((run, dice) => run.Latest!.Moving ? Deed.Stop : Any(dice)),
        ["keeps running or standing in 8 of 10"] = Decides((run, dice) =>
            dice.Next(10) >= 8 ? Any(dice) : run.Latest!.Moving ? Deed.On : Deed.Stop),
        ["stops after a READ"] = Decides((run, dice) => WasRead(run) ? Deed.Stop : Any(dice)),
        ["runs on again after running on"] = DoesAgain(Deed.On),
        ["stops again after a stop"] = DoesAgain(Deed.Stop),
        ["turns again after turning back"] = DoesAgain(Deed.Back),
        ["does the same as eight shots before"] = Decides((run, dice) =>
            run.Shots.Count < 8 ? Any(dice) : run.Shots[^8].Did),
        ["hardly ever stops"] = Decides((_, dice) => dice.Next(12) == 0 ? Deed.Stop : Any(dice, but: Deed.Stop))
    };

    /// <summary>The recorded runs, each played again once for all tests.</summary>
    private static readonly Lazy<SecondCount>[] Replays = [.. GoldenTests.Golden.Select(recorded =>
        new Lazy<SecondCount>(() => SecondCount.Watch(_ => Recording(recorded))))];

    /// <summary>The runs of each player, played once, when the first test asks for them.</summary>
    private static readonly Dictionary<string, Lazy<(SecondCount Count, Card Card)[]>> Played = Players.ToDictionary(
        player => player.Key,
        player => new Lazy<(SecondCount, Card)[]>(() => PlayAll(player.Value)));

    /// <summary>Somebody's hands: which key is down in each step, as long as the run goes on.</summary>
    internal delegate IEnumerable<int> Hands(Run run, Random dice);

    public static TheoryData<int, int, string> RecordedSentences()
    {
        var sentences = new TheoryData<int, int, string>();
        foreach (var (run, sentence, says) in Recorded) sentences.Add(run, sentence, says);
        return sentences;
    }

    public static TheoryData<string> Who() => new(Players.Keys);

    [Theory(DisplayName = "The card is the recorded one")]
    [MemberData(nameof(GoldenTests.Runs), MemberType = typeof(GoldenTests))]
    public void CardIsTheRecordedOne(int number, string who)
    {
        var recorded = GoldenTests.Golden[number].Card.Deserialize<RecordedCard>(JsonSerializerOptions.Web)!;
        Habit[] named = [.. recorded.Named.Select(name =>
            new Habit($"{name[0]}", PlaceIn(name[1]), PlaceIn(name[2]), name[3].GetInt32(), name[4].GetInt32()))];

        // The file doesn't say which of its names are habits. Two always are, and of the single ones those of 31 to 33.
        var habits = named.Length == 2 || number is 31 or 32 or 33;

        var card = new Card(Replays[number].Value.Run);
        NothingWrong($"run {number} ({who})", SecondCount.Compare(
            ("word", card.Word, recorded.Word),
            ("points", card.Points, recorded.Score),
            ("taken", card.Taken, recorded.Sure),
            ("sharp", card.Sharp, recorded.Reads),
            ("late", card.Late, recorded.Late),
            ("habits", string.Join(", ", card.Habits), habits ? string.Join<Habit>(", ", named) : ""),
            ("hunch", card.Hunch, habits ? null : named.SingleOrDefault())));

        static Place? PlaceIn(JsonElement name) => Enum.TryParse<Place>($"{name}", true, out var place) ? place : null;
    }

    [Theory(DisplayName = "The card says the recorded sentence")]
    [MemberData(nameof(RecordedSentences))]
    public void CardSaysTheRecordedSentence(int number, int sentence, string says)
    {
        var came = new Card(Replays[number].Value.Run).Sentences[sentence - 1];
        NothingWrong($"run {number}", SecondCount.Compare(($"sentence {sentence}", came, says)));
    }

    [Theory(DisplayName = "The second count finds every number of the recorded sentence")]
    [MemberData(nameof(RecordedSentences))]
    public void SecondCountFindsTheRecordedNumbers(int number, int sentence, string says) =>
        NothingWrong($"run {number}, sentence {sentence}", CountAgain(number, sentence, says));

    [Theory(DisplayName = "The second reading of the rhythm finds the recorded counts")]
    [InlineData(20, 17, 31)]
    [InlineData(35, 30, 32)]
    public void RhythmIsReadAsRecorded(int number, int count, int of) =>
        Assert.Equal((count, of), Replays[number].Value.Rhythm);

    /// <summary>One thing is wrong in each, so each shows that the second count looks at this thing.</summary>
    [Theory(DisplayName = "The second count notices a wrong sentence")]
    [InlineData(34, 1, "6 of 15 pictures of you are sharp. Luck would get 5.")]
    [InlineData(34, 1, "7 of 14 pictures of you are sharp. Luck would get 5.")]
    [InlineData(34, 1, "7 of 15 pictures of you are sharp. Luck would get 4.")]
    [InlineData(34, 1, "7 of 15 pictures of you are sharp. You had him guessing.")]
    [InlineData(0, 1, "1 of 6 pictures of you are sharp. You had him guessing.")]
    [InlineData(12, 2, "You moved too late. 6 of 28 times.")]
    [InlineData(12, 2, "You moved too late. 5 of 33 times.")]
    [InlineData(12, 2, "No habit he could name.")]
    [InlineData(20, 2, "No habit he could name.")]
    [InlineData(20, 2, "You moved too late. 4 of 28 times.")]
    [InlineData(11, 2, "His hunch: you mostly ran on. 13 of 31.")]
    [InlineData(20, 2, "His hunch: you ran like clockwork. 18 of 31.")]
    [InlineData(20, 2, "His hunch: you ran like clockwork. 17 of 32.")]
    [InlineData(20, 2, "Confirmed: you ran like clockwork. 17 of 31.")]
    [InlineData(32, 2, "His hunch: you never stopped. 0 of 33.")]
    [InlineData(32, 2, "He missed this: you never stopped. 0 of 33.")]
    [InlineData(32, 2, "Confirmed: you hardly ever stopped. 0 of 33.")]
    [InlineData(32, 2, "Confirmed: you never stopped. 33 of 33.")]
    [InlineData(33, 2, "Confirmed: you never did the same thing twice. 32 of 32.")]
    [InlineData(26, 2, "Confirmed: you mostly stopped. 33 of 33.")]
    [InlineData(26, 2, "Confirmed: you never ran on. 0 of 33.")]
    [InlineData(37, 2, "His hunch: while running, you stopped. 8 of 11.")]
    [InlineData(37, 2, "His hunch: standing still, you stopped. 8 of 11.")]
    [InlineData(32, 3, "Next time: run on.")]
    public void SecondCountNoticesWrongSentence(int number, int sentence, string wrong) =>
        Assert.NotEmpty(CountAgain(number, sentence, wrong));

    [Theory(DisplayName = "Every sentence is true when the shots are counted again")]
    [MemberData(nameof(Who))]
    public void EverySentenceIsTrue(string who)
    {
        foreach (var (seed, (count, card)) in Played[who].Value.Index())
        {
            var says = card.Sentences;
            Assert.Equal(3, says.Length);
            NothingWrong($"run {seed}, \"{string.Join(' ', says)}\"",
                [.. count.Pictures(says[0]), .. count.Habit(says[1]), .. count.NextTime(says[2], says[1])]);
        }
    }

    [Fact(DisplayName = "Everything the card can say turns up with these players")]
    public void EverythingTurnsUp()
    {
        string[] everything =
        [
            " is sharp. ", " are sharp. ", "Luck would get ", "You had him guessing.",
            "You moved too late. ", "No habit he could name.", "Confirmed: ", "He missed this: ", "His hunch: ",
            "you never ", "you hardly ever ", "you always ", "you mostly ", "while running, ", "standing still, ",
            "once he had you, ", "after running on, ", "after a stop, ", "after turning back, ",
            " ran on. ", " stopped. ", " turned back. ", " stayed. ",
            " ran on again. ", " stopped again. ", " turned again. ",
            "did the same thing twice. ", "ran like clockwork. ",
            .. SecondCount.Numbers.Select(number => $"did the same as {number} shots before. "),
            "Next time: make up your mind before he warns you.", "The less he expects it, the more it pays.",
            "Prove him wrong.", "Next time: run on.", "Next time: stop.", "Next time: turn back.",
            "Next time: do it twice.", "Next time: break the pattern.", "Next time: lose the rhythm."
        ];
        var said = Played.Values.SelectMany(runs => runs.Value)
            .Select(played => string.Join(' ', played.Card.Sentences)).ToArray();

        Assert.All(everything, words => Assert.Contains(said, card => card.Contains(words)));
    }

    [Fact(DisplayName = "Who picks at random has a confirmed habit in 5 of 100 runs at most")]
    public void LuckIsNoHabit()
    {
        var confirmed = Played[PicksAtRandom].Value.Count(played => played.Card.Habits.Count > 0);
        Assert.InRange(confirmed, 0, RunsEach * 5 / 100);
    }

    [Fact(DisplayName = "The clockwork count is the same when somebody else reads the rhythm")]
    public void ClockworkIsCountedAgain()
    {
        var named = Played[TwoKeys].Value
            .SelectMany(played => played.Card.Habits, (played, habit) => (played.Count.Rhythm, Habit: habit))
            .Where(both => both.Habit.Kind == "rhythm")
            .ToArray();

        Assert.True(named.Length >= 25, $"Only {named.Length} cards name the rhythm");
        Assert.All(named, both => Assert.Equal(both.Rhythm, (both.Habit.Count, both.Habit.Of)));
    }

    /// <summary>
    /// 7 of 10 and 6 of 8 are equally likely here, both 1161 in 59049. A double rounds them differently and puts the
    /// second one first. It mattered in 6 of 154,000 runs.
    /// </summary>
    [Fact(DisplayName = "Of two habits that are equally likely by luck he names the one he looks for first")]
    public void EqualsStayInOrder()
    {
        var (_, card) = Play(Players[PicksAtRandom], seed: 37085);
        Assert.Equal("His hunch: standing still, you ran on. 7 of 10.", card.Sentences[1]);
    }

    /// <summary>
    /// The prototype says the same about these hands. Whoever divides by the number of moves finds nothing here.
    /// </summary>
    [Fact(DisplayName = "Somebody who only taps a key makes no move at all and has habits too")]
    public void TapsAreNoMoves()
    {
        var count = SecondCount.Watch(Taps);
        var card = new Card(count.Run);

        Assert.All(count.Run.Shots, shot => Assert.Equal(Deed.Near, shot.Did));
        Assert.Equal([new Habit("rhythm", null, null, 31, 31), new Habit("twice", null, null, 32, 32)], card.Habits);
        NothingWrong("taps", count.Habit(card.Sentences[1]));

        static IEnumerable<int> Taps(Run run)
        {
            while (!run.Over) yield return run.Latest is { } warning && run.Time - warning.Time < 0.15 ? 1 : 0;
        }
    }

    /// <summary>What the second count finds wrong with a sentence about a recorded run.</summary>
    private static string[] CountAgain(int number, int sentence, string says)
    {
        var count = Replays[number].Value;
        return sentence switch
        {
            1 => count.Pictures(says),
            2 => count.Habit(says),
            _ => count.NextTime(says, Recorded.Single(row => row.Run == number && row.Sentence == 2).Says)
        };
    }

    /// <summary>The hands of a recorded run. The file only has the steps in which the key changes.</summary>
    private static IEnumerable<int> Recording(GoldenTests.Recorded recorded)
    {
        var changes = recorded.Keys.ToDictionary(change => change[0], change => change[1]);
        var key = 0;
        for (var step = 1; ; step++) yield return key = changes.GetValueOrDefault(step, key);
    }

    /// <summary>Side by side, because these runs take longer than all other tests.</summary>
    private static (SecondCount Count, Card Card)[] PlayAll(Hands hands) =>
        ParallelEnumerable.Range(0, RunsEach).AsOrdered().Select(seed => Play(hands, seed)).ToArray();

    private static (SecondCount Count, Card Card) Play(Hands hands, int seed)
    {
        var dice = new Random(seed);
        var count = SecondCount.Watch(run => hands(run, dice));
        return (count, new Card(count.Run));
    }

    /// <summary>Hands that hold a key until the next warning. Some time after it they do what they choose.</summary>
    internal static Hands Decides(Func<Run, Random, Deed> choose, double soonest = 0.2, double latest = 0.5)
    {
        return Keys;

        IEnumerable<int> Keys(Run run, Random dice)
        {
            var key = 1;
            while (true)
            {
                while (run.Latest == Last(run)) yield return key;

                var warning = run.Latest!;
                var chosen = choose(run, dice);
                var moment = warning.Time + soonest + (latest - soonest) * dice.NextDouble();
                while (run.Time < moment) yield return key;

                key = chosen switch
                {
                    Deed.On => warning.Direction,
                    Deed.Back => -warning.Direction,
                    _ => 0
                };
                while (run.Latest != Last(run)) yield return key;
            }
        }
    }

    /// <summary>After a READ they pick at random, because the card counts what you do then as another habit.</summary>
    private static Hands DoesAgain(Deed move) =>
        Decides((run, dice) => Last(run)?.Did == move && !WasRead(run) ? move : Any(dice));

    /// <summary>
    /// Hands that press the same keys over and over and never look. The spread is that of a bell curve.
    /// </summary>
    private static Hands Beats(double spread, params (int Key, double Seconds)[] keys)
    {
        return Keys;

        IEnumerable<int> Keys(Run run, Random dice)
        {
            while (!run.Over)
            {
                foreach (var (key, seconds) in keys)
                {
                    var bell = Math.Sqrt(-2 * Math.Log(1 - dice.NextDouble())) * Math.Cos(Math.Tau * dice.NextDouble());
                    var steps = Math.Round((seconds + spread * bell) * 120);
                    for (var step = 0; step < steps; step++) yield return key;
                }
            }
        }
    }

    internal static Deed Any(Random dice, Deed? but = null)
    {
        Deed[] moves = [.. SecondCount.Moves.Where(move => move != but)];
        return moves[dice.Next(moves.Length)];
    }

    private static Shot? Last(Run run) => run.Shots is [.., var last] ? last : null;

    private static bool WasRead(Run run) => Last(run) is { Test: false, Hit: true };

    private static void NothingWrong(string where, string[] differences) =>
        Assert.True(differences.Length == 0, $"{where}, {string.Join("\n", differences)}");

    private record RecordedCard(string Word, int Score, int Sure, int Reads, int Late, JsonElement[][] Named);
}
