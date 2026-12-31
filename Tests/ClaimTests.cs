using static Unreadable.CardTests;

namespace Unreadable;

/// <summary>
/// What the page and the texts say about the rules, one test for one claim. The dice are the same every time, so a
/// number in here only changes when the rules do. Numbers of the rules are typed once more, as a text has them.
/// </summary>
public class ClaimTests
{
    /// <summary>So many runs, because "1 of 100" can't be seen in forty.</summary>
    private const int Many = 2000;

    /// <summary>What the page adds to a run: 3, 2, 1 before it, and the look back at the first READ.</summary>
    private const double CountDown = 3, LookBack = 0.9;

    /// <summary>They pick at random 0.35 s after the warning, or half a second. The spread is 0.07.</summary>
    private static readonly Lazy<Played[]>
        QuickHands = new(() => PlayAll(Decides((_, dice) => Any(dice), soonest: 0.23, latest: 0.47))),
        SlowHands = new(() => PlayAll(Decides((_, dice) => Any(dice), soonest: 0.38, latest: 0.62)));

    private static readonly Lazy<Played[]> NeverLooks = new(() => PlayAll(PressesAnyKey));

    /// <summary>To this one somebody in line calls out where he expects the player least.</summary>
    private static readonly Lazy<Played[]> KnowsHisChances = new(() => PlayAll(
        Decides((run, _) => (Deed)Array.IndexOf(run.Latest!.Chances, run.Latest.Chances.Min())), runs: 100));

    /// <summary>These are READ most often, and each READ stops the clock.</summary>
    private static readonly Lazy<Played[]>
        HoldsAKey = new(() => PlayAll(Holds(1), runs: 1)),
        TouchesNothing = new(() => PlayAll(Holds(0), runs: 1)),
        AlwaysTurnsBack = new(() => PlayAll(Repeats([Deed.Back]), runs: 100));

    private static IEnumerable<Played> Everybody =>
    [
        .. QuickHands.Value, .. SlowHands.Value, .. NeverLooks.Value, .. KnowsHisChances.Value,
        .. HoldsAKey.Value, .. TouchesNothing.Value, .. AlwaysTurnsBack.Value
    ];

    private static IEnumerable<Shot> ShotsThatCount =>
        Everybody.SelectMany(played => played.Run.Shots).Where(shot => !shot.Test);

    [Theory(DisplayName = "A fixed pattern ends on READ, with slow hands in 95 of 100 runs at least")]
    [InlineData(Deed.On)]
    [InlineData(Deed.Stop)]
    [InlineData(Deed.Back)]
    [InlineData(Deed.On, Deed.Back)]
    [InlineData(Deed.Stop, Deed.Back)]
    [InlineData(Deed.Stop, Deed.On, Deed.Back)]
    [InlineData(Deed.On, Deed.On, Deed.Stop, Deed.Back)]
    public void PatternEndsOnRead(params Deed[] pattern)
    {
        Assert.Equal(100, EndOnRead(PlayAll(Repeats(pattern), runs: 100)));
        Assert.InRange(EndOnRead(PlayAll(Repeats(pattern, soonest: 0.38, latest: 0.62), runs: 100)), 95, 100);
    }

    /// <summary>By luck he is right one time in three. Without the idea for a row he stays under its mark.</summary>
    [Theory(DisplayName = "By the last ten shots he knows what you mostly do, what you repeat, and your rhythm")]
    [InlineData("runs on in 8 of 10", 0.72)]
    [InlineData("does the same as eight shots before", 0.9)]
    [InlineData(TwoKeys, 0.9)]
    public void HabitIsFound(string who, double atLeast) => Assert.InRange(
        GuessedRight(PlayAll(Players[who], runs: 400).SelectMany(played => played.Run.Shots.TakeLast(10))), atLeast, 1);

    [Fact(DisplayName = "He guesses what you do after a READ more often than luck would")]
    public void AnswerToReadIsFound() => Assert.InRange(
        GuessedRight(PlayAll(Players["stops after a READ"], runs: 400)
            .SelectMany(played => played.Run.Shots.Zip(played.Run.Shots.Skip(1)))
            .Where(pair => IsRead(pair.First)).Select(pair => pair.Second)), 0.58, 1);

    [Fact(DisplayName = "Somebody who picks at random ends on READ in 2 of 100 runs at most")]
    public void LuckHardlyEverEndsOnRead()
    {
        Assert.InRange(EndOnRead(QuickHands.Value), 0, Many / 100);
        Assert.InRange(EndOnRead(SlowHands.Value), 0, Many / 50);
    }

    [Fact(DisplayName = "Luck gets one picture in three, and four in ten if you need half a second")]
    public void LuckGetsOneInThree()
    {
        Assert.InRange(SharpOnes(QuickHands), 0.31, 0.36);
        Assert.InRange(SharpOnes(SlowHands), 0.38, 0.42);

        static double SharpOnes(Lazy<Played[]> who) =>
            who.Value.Sum(played => played.Card.Sharp) / (double)who.Value.Sum(played => played.Card.Taken);
    }

    [Fact(DisplayName = "Pressing any key without looking pays no less than picking at random after half a second")]
    public void NotLookingPays()
    {
        Assert.InRange(MiddlePoints(NeverLooks), 2600, 2750);
        Assert.InRange(MiddlePoints(NeverLooks), MiddlePoints(SlowHands), int.MaxValue);
    }

    [Fact(DisplayName = "0.15 s more to react are worth less than 100 points")]
    public void MoreTimeIsWorthLittle() =>
        Assert.InRange(MiddlePoints(QuickHands) - MiddlePoints(SlowHands), 0, 100);

    /// <summary>
    /// His doubt never lets the sum of 28 shots pass 2,946.5, and rounding adds half a point to each at most.
    /// </summary>
    [Fact(DisplayName = "Nobody gets much more than 2,950 points, not even somebody who knows what he expects")]
    public void PointsHaveALimit()
    {
        Assert.InRange(Everybody.Max(played => played.Card.Points), 2900, 2960);
        Assert.InRange(MiddlePoints(KnowsHisChances), 2900, 2960);
    }

    [Fact(DisplayName = "A run takes at most 60 s on the wall, with the look back")]
    public void RunTakesAMinuteAtMost() =>
        Assert.InRange(Everybody.Max(played => played.Seconds) + LookBack, 45, 60);

    /// <summary>Counted from the first key press. Whoever is quicker or never looks waits a little longer.</summary>
    [Fact(DisplayName = "Picking at random after half a second you are READ after 20 s, nine of ten within 37 s")]
    public void FirstReadComesSoon()
    {
        var times = SlowHands.Value.Select(played => CountDown + played.FirstRead).Order().ToArray();
        Assert.InRange(times[Many / 2], 19.5, 20.5);
        Assert.InRange(times[Many * 9 / 10], 36, 37);
    }

    [Fact(DisplayName = "Every run has 5 test shots and 28 that count")]
    public void FiveAndTwentyEight() =>
        Assert.DoesNotContain(Everybody, played => played.Run.Shots.ToLookup(shot => shot.Test) is var shots
            && (shots[true].Count(), shots[false].Count()) != (5, 28));

    [Fact(DisplayName = "The test shots pay nothing, and after them he still gives each place one chance in three")]
    public void ChancesAreEvenAfterTestShots()
    {
        var testShots = Everybody.SelectMany(played => played.Run.Shots.Take(5));
        Assert.Equal([0], testShots.Select(shot => shot.Points).Distinct());
        Assert.DoesNotContain(Everybody, played =>
            played.Run.Shots[5].Chances.Any(chance => Math.Abs(chance - 1 / 3.0) > 1e-9));
    }

    /// <summary>The same move in shot 6 and in shot 7, but another one in the test shots.</summary>
    [Fact(DisplayName = "From then on he also compares you with what you did in the test shots")]
    public void TestShotsAreRemembered()
    {
        Assert.NotEqual(AtShotSeven(Deed.On), AtShotSeven(Deed.Back));

        static double[] AtShotSeven(Deed inTestShots) =>
            Play(Decides((run, _) => run.Shots.Count < 5 ? inTestShots : Deed.On), seed: 0).Run.Shots[6].Chances;
    }

    [Fact(DisplayName = "He wants half the chances, then less, down to 36 in 100, and no picture five times at most")]
    public void HeGetsImpatient()
    {
        // After no shot without a picture, after one, after two and so on.
        double[] wanted = [0.5, 0.45, 0.4, 0.36, 0.36, 0];
        Assert.DoesNotContain(Everybody, played =>
        {
            var without = 0;
            return played.Run.Shots.Where(shot => !shot.Test).Any(shot =>
            {
                var takesOne = shot.Chances.Max() >= wanted[without];
                without = takesOne ? 0 : without + 1;
                return shot.Fired != takesOne;
            });
        });
    }

    [Fact(DisplayName = "His picture stands where he expects you")]
    public void PictureStandsWhereHeExpectsYou() => Assert.DoesNotContain(ShotsThatCount, shot =>
    {
        var far = (shot.Aim - shot.X) * shot.Direction;
        var (stop, on) = shot.Moving ? (80, 290) : (-128, 128);
        var place = far >= on ? Place.On : far >= stop ? Place.Stop : Place.Back;
        return shot.Chances[(int)place] < shot.Chances.Max();
    });

    [Fact(DisplayName = "READ means that he took a picture and you stand in it, and it pays nothing")]
    public void ReadPaysNothing()
    {
        Assert.DoesNotContain(ShotsThatCount, shot =>
            shot.Hit != (shot.Fired && Math.Abs(shot.End - shot.Aim) <= 128));
        Assert.Equal([0], ShotsThatCount.Where(shot => shot.Hit).Select(shot => shot.Points).Distinct());
    }

    [Fact(DisplayName = "The less he expects it, the more it pays: 1 in 3 gives 100 points, 1 in 10 210, 9 in 10 10")]
    public void SurprisePays()
    {
        var paid = ShotsThatCount.Where(shot => !shot.Hit)
            .Select(shot => (Chance: shot.Chances[(int)shot.Where], shot.Points))
            .OrderBy(shot => shot.Chance).ToArray();

        Assert.DoesNotContain(paid, shot => shot.Points <= 0);
        Assert.DoesNotContain(paid.Zip(paid.Skip(1)), pair => pair.First.Points < pair.Second.Points);
        Assert.Equal([210, 100, 10], new[] { 1 / 10.0, 1 / 3.0, 9 / 10.0 }.Select(chance =>
            paid.MinBy(shot => Math.Abs(shot.Chance - chance)).Points));
    }

    [Fact(DisplayName = "The last word goes by points: READ below 2,000, UNREADABLE from 2,600, UNREAD between them")]
    public void WordGoesByPoints() => Assert.DoesNotContain(Everybody, played => played.Card.Word !=
        (played.Card.Points < 2000 ? "READ" : played.Card.Points >= 2600 ? "UNREADABLE" : "UNREAD"));

    [Theory(DisplayName = "The forest has no ends")]
    [InlineData(-1)]
    [InlineData(1)]
    public void ForestHasNoEnds(int key) => Assert.Equal(800 + key * 45 * 440, Play(Holds(key), seed: 0).Run.X, 10.0);

    private static int MiddlePoints(Lazy<Played[]> who) =>
        who.Value.Select(played => played.Card.Points).Order().ElementAt(who.Value.Length / 2);

    private static int EndOnRead(Played[] runs) => runs.Count(played => played.Card.Word == "READ");

    private static double GuessedRight(IEnumerable<Shot> shots) =>
        shots.Average(shot => shot.Guess == shot.Where ? 1.0 : 0);

    private static bool IsRead(Shot shot) => shot is { Test: false, Hit: true };

    /// <summary>Long enough for every run.</summary>
    private static Hands Holds(int key) => (_, _) => Enumerable.Repeat(key, 10_000);

    private static Hands Repeats(Deed[] pattern, double soonest = 0.23, double latest = 0.47) =>
        Decides((run, _) => pattern[run.Shots.Count % pattern.Length], soonest, latest);

    /// <summary>Left, right or no key, each for 0.1 to 1 s, whatever he does.</summary>
    private static IEnumerable<int> PressesAnyKey(Run run, Random dice)
    {
        while (!run.Over)
        {
            var (key, steps) = (dice.Next(-1, 2), dice.Next(12, 121));
            for (var step = 0; step < steps; step++) yield return key;
        }
    }

    private static Played[] PlayAll(Hands hands, int runs = Many) =>
        ParallelEnumerable.Range(0, runs).AsOrdered().Select(seed => Play(hands, seed)).ToArray();

    /// <summary>Counts every step, because those in which the clock stands still take time too.</summary>
    private static Played Play(Hands hands, int seed)
    {
        var run = new Run();
        var (steps, firstRead) = (0, double.PositiveInfinity);
        foreach (var key in hands(run, new Random(seed)).TakeWhile(_ => !run.Over))
        {
            steps++;
            if (run.Step(key) != Happened.InPicture || !IsRead(run.Shots[^1])) continue;
            firstRead = Math.Min(firstRead, steps / 120.0);
        }
        return new Played(run, new Card(run), steps / 120.0, firstRead);
    }

    /// <summary>A finished run, how long it took on the wall, and when the first READ came.</summary>
    private record Played(Run Run, Card Card, double Seconds, double FirstRead);
}
