using System.Text.Json;

namespace Unreadable;

/// <summary>
/// Forty runs, recorded before this repo began. The rules in C# have to play them the same, number by number.
/// Runs count from 0 as in the file, shots and steps from 1.
/// </summary>
public class GoldenTests
{
    internal static readonly Recorded[] Golden = JsonSerializer.Deserialize<Recorded[]>(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "golden.json")), JsonSerializerOptions.Web)!;

    /// <summary>What the file calls the reports of a step.</summary>
    private static readonly Dictionary<string, Happened> Reports = new()
    {
        ["flash"] = Happened.Warning,
        ["hit"] = Happened.InPicture,
        ["dodge"] = Happened.NotInPicture,
        ["click"] = Happened.NoPicture,
        ["over"] = Happened.Over
    };

    /// <summary>The 13 values of a recorded shot, in the order of the file.</summary>
    private static readonly (string Name, Func<Shot, object> Of)[] Values =
    [
        ("time", shot => shot.Time),
        ("moving", shot => shot.Moving),
        ("guess", shot => shot.Guess),
        ("sure", shot => shot.Sure),
        ("chance for on", shot => shot.Chances[0]),
        ("chance for stop", shot => shot.Chances[1]),
        ("chance for back", shot => shot.Chances[2]),
        ("middle of the photo", shot => shot.Aim),
        ("end", shot => shot.End),
        ("place", shot => shot.Where),
        ("deed", shot => shot.Did),
        ("hit", shot => shot.Hit),
        ("points", shot => shot.Points)
    ];

    /// <summary>So many of them he knows when he warns. The others come with the shot.</summary>
    private const int KnownAtWarning = 8;

    private static readonly Lazy<int> ShotsThatFit =
        new(() => Enumerable.Range(0, Golden.Length).Sum(number => Play(number).Fitting));

    public static TheoryData<int, string> Runs()
    {
        var runs = new TheoryData<int, string>();
        for (var number = 0; number < Golden.Length; number++) runs.Add(number, Golden[number].Who);
        return runs;
    }

    [Fact(DisplayName = "The file holds forty runs with 33 shots each and a card")]
    public void FileHoldsFortyRuns()
    {
        Assert.Equal(40, Golden.Length);
        Assert.All(Golden, run =>
        {
            Assert.Equal(33, run.Beats.Length);
            Assert.Equal(JsonValueKind.String, run.Card.GetProperty("word").ValueKind);
        });
    }

    [Theory(DisplayName = "Comes out as recorded")]
    [MemberData(nameof(Runs))]
    public void ComesOutAsRecorded(int number, string who)
    {
        var differences = Play(number).Differences;
        if (differences.Count == 0) return;

        Assert.Fail($"run {number} ({who}), {differences[0]}\n{ShotsThatFit.Value:N0} of the 1,320 shots fit");
    }

    /// <summary>
    /// The forty have six decimals. This run was found among 32,000 more, played by the prototype and by these rules:
    /// at his eighth warning stop and back differ in the last digit only, and that one decides his guess.
    /// </summary>
    [Fact(DisplayName = "His chances are the recorded ones to the last digit, because a guess can hang on it")]
    public void LastDigitFallsAsRecorded()
    {
        var run = Walk(new Run(), (135, 0), (341, 1), (173, -1), (175, 0), (173, -1), (169, 0), (105, -1));
        Assert.Equal(Happened.Warning, run.Step(-1));
        Assert.Equal(Place.Back, run.Latest!.Guess);

        Walk(run, (156, -1));
        Assert.Equal(Happened.Warning, run.Step(-1));
        Assert.Equal([0.2979186797269858, 0.39854896371016546, 0.3035323565628488], run.Latest.Chances);
        Assert.Equal([-660.7222222222225, -448.6111111111094, -136.94444444444105], run.Latest.Middles);
    }

    /// <summary>Another run of the prototype: you let go in the very step of the warning.</summary>
    [Fact(DisplayName = "The rhythm he hears goes on from the key you have just changed and the speed you have")]
    public void RhythmGoesOnFromNow()
    {
        var run = Walk(new Run(), (316, -1), (104, 1), (71, 0), (166, -1), (313, 0), (162, 1), (1, -1));
        Assert.Equal(Happened.Warning, run.Step(0));
        Assert.Equal([0.33333333333333337, 0.31333333333333335, 0.3533333333333334], run.Latest!.Chances);
    }

    [Fact(DisplayName = "The legs run at full speed after 60 steps to the right")]
    public void LegsRun()
    {
        var run = Walk(new Run(), (60, 1));

        Assert.Equal(1018.277778, run.X, 6);
        Assert.Equal(440, run.Speed, 6);
    }

    [Fact(DisplayName = "The legs have turned round after 6 steps to the left")]
    public void LegsTurnRound()
    {
        var before = Walk(new Run(), (60, 1));
        var run = Walk(new Run(), (60, 1), (6, -1));

        Assert.Equal(-440, run.Speed, 6);
        Assert.Equal(11.666667, before.X - run.X, 6);
    }

    [Fact(DisplayName = "The legs stand 25 steps after the key is let go")]
    public void LegsStand()
    {
        var before = Walk(new Run(), (60, 1));
        var run = Walk(new Run(), (60, 1), (25, 0));

        Assert.Equal(0, run.Speed);
        Assert.Equal(42.166667, run.X - before.X, 6);
    }

    [Fact(DisplayName = "The legs already run before 0, but he waits for 0.8 on the run's clock")]
    public void StartsBeforeZero()
    {
        var run = Walk(new Run(startsAt: -1), (120, 1));
        Assert.Equal(1238.277778, run.X, 6);
        Assert.Null(run.Latest);

        Walk(run, (100, 1));
        Assert.NotNull(run.Latest);
        Assert.Equal(0.8, run.Latest.Time, 0.01);
    }

    [Fact(DisplayName = "An open warning says nothing yet about its shot, and then it is the last of the shots")]
    public void WarningBecomesShot()
    {
        // These hands are too late. So place, deed, late and hit all change when the shot lands.
        var run = Walk(new Run(), (185, 0), (20, 1));
        var open = run.Latest;
        Assert.NotNull(open);
        Assert.Equal(800, open.X);
        Assert.Empty(run.Shots);
        Assert.Equal((0.0, 0.0, Place.On, Deed.On), (open.End, open.Far, open.Where, open.Did));
        Assert.Equal((false, false, 0), (open.Late, open.Hit, open.Points));

        run.Step(1);
        Assert.Same(open, run.Latest);
        Assert.Same(open, Assert.Single(run.Shots));
        Assert.Equal((run.X, run.X - 800, Place.Stop, Deed.Late), (open.End, open.Far, open.Where, open.Did));
        Assert.Equal((true, true), (open.Late, open.Hit));
        Assert.Equal(open.Time + 1.4, run.NextWarning);
    }

    /// <summary>The prototype says the same. The forty don't notice if such a border moves by a step.</summary>
    [Fact(DisplayName = "One step decides between stop, late and near")]
    public void OneStepDecidesTheDeed()
    {
        // The last key was only tapped, or it came too late.
        Assert.Equal(Deed.Stop, DidAfter((194, 0), (12, 1)));
        Assert.Equal(Deed.Late, DidAfter((193, 0), (13, 1)));

        // The rest is too short for a stop, or just long enough.
        Assert.Equal(Deed.Near, DidAfter((137, 1), (24, 0), (20, -1), (25, 1)));
        Assert.Equal(Deed.Stop, DidAfter((137, 1), (25, 0), (20, -1), (24, 1)));

        // The last key has pushed too little in all, or just enough. Two short rests don't make a long one.
        Assert.Equal(Deed.Late, DidAfter((127, 1), (20, 0), (16, -1), (20, 0), (23, 1)));
        Assert.Equal(Deed.Near, DidAfter((127, 1), (20, 0), (15, -1), (20, 0), (24, 1)));
    }

    [Fact(DisplayName = "A pause ends at 0, not below")]
    public void PauseEndsAtZero()
    {
        // Whoever touches nothing stands in his first picture.
        var run = Walk(new Run(), (206, 0));
        Assert.Equal(0.15, run.Pause);

        Walk(run, (19, 0));
        Assert.Equal(0, run.Pause);
    }

    [Fact(DisplayName = "After the end a step reports nothing and changes nothing")]
    public void StaysOver()
    {
        var run = Walk(new Run(), (10_000, 0));
        Assert.True(run.Over);

        var before = (run.Time, run.X, run.Speed, run.Direction, run.Points, run.Shots.Count);
        Assert.Equal(Happened.Nothing, run.Step(1));
        Assert.Equal(before, (run.Time, run.X, run.Speed, run.Direction, run.Points, run.Shots.Count));
    }

    private static Run Walk(Run run, params (int Steps, int Key)[] hands)
    {
        foreach (var (steps, key) in hands)
        {
            for (var step = 0; step < steps; step++) run.Step(key);
        }
        return run;
    }

    /// <summary>For hands that stop with the first shot.</summary>
    private static Deed DidAfter(params (int Steps, int Key)[] hands) => Walk(new Run(), hands).Shots.Single().Did;

    /// <summary>Plays the keys of a run again: what differs, in the order it happens, and how many shots fit.</summary>
    private static (List<string> Differences, int Fitting) Play(int number)
    {
        var recorded = Golden[number];
        var keys = recorded.Keys.ToDictionary(change => change[0], change => change[1]);
        var said = recorded.Said.ToDictionary(report => report[0].GetInt32(), report => Reports[$"{report[1]}"]);
        var differences = new List<string>();
        var run = new Run();
        var key = 0;

        for (var step = 1; step <= said.Keys.Max(); step++)
        {
            key = keys.GetValueOrDefault(step, key);
            var happened = run.Step(key);

            // What he knows at the warning is compared right there. Worked out afterwards it would be no guess.
            differences.AddRange(happened switch
            {
                Happened.Nothing or Happened.Over => [],
                Happened.Warning => Compare(run.Latest!, run.Shots.Count, KnownAtWarning),
                _ => Compare(run.Shots[^1], run.Shots.Count - 1, Values.Length)
            });

            var expected = said.GetValueOrDefault(step);
            if (happened != expected) differences.Add($"step {step}: {happened} instead of {expected}");
        }

        var score = recorded.Card.GetProperty("score").GetInt32();
        if (run.Points != score) differences.Add($"points in all: {run.Points} instead of {score}");
        return (differences, run.Shots.Where((shot, index) => !Compare(shot, index, Values.Length).Any()).Count());

        IEnumerable<string> Compare(Shot shot, int index, int known)
        {
            // A shot too many has nothing to be compared with. Its report gives it away.
            var beat = recorded.Beats.ElementAtOrDefault(index) ?? [];
            foreach (var ((name, value), expected) in Values.Zip(beat).Take(known))
            {
                var came = Text(value(shot));
                if (came != $"{expected}") yield return $"shot {index + 1}, {name}: {came} instead of {expected}";
            }
        }
    }

    /// <summary>As the file has it: names in small letters, numbers with six decimals and a half going up.</summary>
    private static string Text(object value) => value switch
    {
        double number => $"{Math.Floor(number * 1e6 + 0.5) / 1e6:0.######}",
        Enum name => name.ToString().ToLowerInvariant(),
        _ => $"{value}"
    };

    internal record Recorded(string Who, int[][] Keys, JsonElement[][] Said, JsonElement[][] Beats, JsonElement Card);
}
