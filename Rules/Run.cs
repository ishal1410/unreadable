namespace Unreadable;

/// <summary>Where you are when the shot lands: you went on, you stopped, or you turned back.</summary>
public enum Place { On, Stop, Back }

/// <summary>
/// What your keys did between a warning and its shot. Late: the key that was to get you out of stop came too late.
/// Near: you ended in stop, but it was no clean one.
/// </summary>
public enum Deed { On, Stop, Back, Late, Near }

/// <summary>What a step reports. When a shot lands you are in his picture, or you aren't, or he took none.</summary>
public enum Happened { Nothing, Warning, InPicture, NotInPicture, NoPicture, Over }

/// <summary>One run of the game. Times are in seconds, lengths in the run's own units.</summary>
public class Run
{
    public const double WarningToShot = 0.9;

    /// <summary>From the middle of his photo to its edge.</summary>
    public const double HalfPicture = 128;

    /// <summary>Units a second.</summary>
    public const double TopSpeed = 440;

    public const double Length = 45;

    public const int TestShots = 5;

    /// <summary>The clock stands still for this long after the first READ.</summary>
    public const double FirstPause = 1.2;

    internal const double OneStep = 1.0 / 120;

    /// <summary>By how much the speed can change in a second, with a key down and without one.</summary>
    private const double ChangeWithKey = 28_000, ChangeWithoutKey = 2_200;

    private const double FirstWarning = 0.8;

    /// <summary>In the test shots he takes a little longer.</summary>
    private const double WarningToWarning = 1.3, WarningToWarningInTest = 1.4;

    private readonly List<Shot> _shots = [];
    private readonly Reader _reader;
    private Shot? _warning;

    /// <param name="startsAt">0 or less. You can walk from then on, but his first warning still comes at 0.8.</param>
    public Run(double startsAt = 0)
    {
        Time = startsAt;
        _reader = new Reader(_shots);
    }

    public double Time { get; private set; }
    public double X { get; private set; } = 800;
    public double Speed { get; private set; }
    public int Direction { get; private set; } = 1;

    /// <summary>As long as this is above 0 the clock stands still.</summary>
    public double Pause { get; private set; }

    /// <summary>After the last shot this one never comes, because its shot would land after the end.</summary>
    public double NextWarning { get; private set; } = FirstWarning;

    /// <summary>The open warning. When its shot has landed it is also the last of Shots.</summary>
    public Shot? Latest { get; private set; }
    public IReadOnlyList<Shot> Shots => _shots;
    public int Points => _shots.Sum(shot => shot.Points);
    public bool Over => Time >= Length;

    /// <summary>Plays 1/120 s with the key that is down: -1 for left, 1 for right, 0 for none.</summary>
    public Happened Step(int key)
    {
        if (Over) return Happened.Nothing;

        // Before the pause, because your hands go on while the clock stands still.
        _reader.Hear(key);

        if (Pause > 0)
        {
            Pause = Math.Max(0, Pause - OneStep);
            return Happened.Nothing;
        }

        Time += OneStep;
        if (key != 0) Direction = key;
        (X, Speed) = Walk(X, Speed, key, OneStep);
        _warning?.Note(key);

        var shotStillFits = NextWarning + WarningToShot <= Length;
        if (_warning is null && Time >= NextWarning && shotStillFits) return Warn(key != 0);
        if (_warning is not null && Time >= _warning.Time + WarningToShot) return Land(_warning);
        return Over ? Happened.Over : Happened.Nothing;
    }

    /// <summary>How the legs go on for a moment. To foresee a rhythm he lets them run ahead by the same rule.</summary>
    internal static (double X, double Speed) Walk(double x, double speed, int key, double seconds)
    {
        var most = (key == 0 ? ChangeWithoutKey : ChangeWithKey) * seconds;
        speed += Math.Clamp(key * TopSpeed - speed, -most, most);
        return (x + speed * seconds, speed);
    }

    private Happened Warn(bool moving)
    {
        var test = _shots.Count < TestShots;
        var chances = _reader.Chances(moving, Direction, Speed);

        _warning = new Shot
        {
            Time = Time,
            X = X,
            Direction = Direction,
            Moving = moving,
            Test = test,
            Chances = chances,
            Sure = !test && _reader.IsSure(chances.Max()),
            RhythmLedTo = _reader.RhythmLedTo,
            Middles = [Middle(Place.On), Middle(Place.Stop), Middle(Place.Back)]
        };
        Latest = _warning;
        return Happened.Warning;

        double Middle(Place place) => _reader.Middle(place, moving) * Direction + X;
    }

    private Happened Land(Shot shot)
    {
        shot.Land(X);
        _shots.Add(shot);
        _warning = null;
        if (!shot.Test) _reader.Learn(shot.Where);

        NextWarning = shot.Time + (shot.Test ? WarningToWarningInTest : WarningToWarning);
        Pause = PauseAfter(shot);

        if (!shot.Fired) return Happened.NoPicture;
        return shot.Hit ? Happened.InPicture : Happened.NotInPicture;
    }

    private double PauseAfter(Shot shot)
    {
        var reads = _shots.Count(other => other is { Hit: true, Test: false });
        return shot switch
        {
            { Test: true } => shot.Hit ? 0.15 : 0,
            { Hit: true } when reads == 1 => FirstPause,
            { Hit: true } when reads <= 6 => 0.7,
            { Hit: true } => 0.4,
            { Fired: true } => 0.25,
            _ => 0
        };
    }
}

/// <summary>A warning and the shot that lands 0.9 s later.</summary>
public class Shot
{
    /// <summary>A key that was down for less was only tapped.</summary>
    private const double ShortestPress = 0.1;

    /// <summary>Whoever leaves the keys alone for so long wanted to stop.</summary>
    private const double ShortestRest = 0.2;

    /// <summary>A key that has pushed for so long in all was not pressed too late.</summary>
    private const double ShortestPushInAll = 0.45;

    /// <summary>Where on, stop and back begin and end, measured from the warning in its direction.</summary>
    private static readonly (double From, double To)[]
        WhenMoving = [(290, 546), (80, 290), (-382, 80)],
        WhenStanding = [(128, 396), (-128, 128), (-396, -128)];

    // What the keys have done since the warning, in seconds. On is the key in its direction, back the other one.
    private int _key;
    private double _held, _rest, _on, _back;

    // He knows this when he warns.
    public double Time { get; internal init; }
    public double X { get; internal init; }
    public int Direction { get; internal init; }
    public bool Moving { get; internal init; }
    public bool Test { get; internal init; }

    /// <summary>How likely he thinks on, stop and back are.</summary>
    public double[] Chances { get; internal init; } = [];

    /// <summary>Of two equal chances the first one counts.</summary>
    public Place Guess => (Place)Array.IndexOf(Chances, Chances.Max());
    public bool Sure { get; internal init; }

    /// <summary>In a test shot he always takes a picture, after them only when he is sure.</summary>
    public bool Fired => Test || Sure;

    /// <summary>The place your rhythm led to, or null when he heard none. Kept for the card.</summary>
    internal Place? RhythmLedTo { get; init; }

    /// <summary>Where the middle of his photo would be for on, stop and back.</summary>
    public double[] Middles { get; internal init; } = [];

    /// <summary>In a test shot he aims at stop, whatever he guesses.</summary>
    public double Aim => Middles[(int)(Test ? Place.Stop : Guess)];

    // Until the shot has landed this is 0 or false.
    public double End { get; private set; }

    /// <summary>How far the end is from the warning, in its direction.</summary>
    public double Far { get; private set; }
    public Place Where { get; private set; }
    public Deed Did { get; private set; }
    public bool Late => Did == Deed.Late;

    /// <summary>You stand in the picture he took. In a test shot that is no READ.</summary>
    public bool Hit { get; private set; }
    public int Points { get; private set; }

    internal static (double From, double To) Range(Place place, bool moving) =>
        (moving ? WhenMoving : WhenStanding)[(int)place];

    /// <summary>Where a place begins belongs to it. Beyond the outer ends it is still on or back.</summary>
    internal static Place PlaceAt(double far, bool moving)
    {
        if (far >= Range(Place.On, moving).From) return Place.On;
        return far >= Range(Place.Stop, moving).From ? Place.Stop : Place.Back;
    }

    internal void Note(int key)
    {
        _held = key == _key ? _held + Run.OneStep : Run.OneStep;
        _key = key;
        if (key == 0) _rest = Math.Max(_rest, _held);
        if (key == Direction) _on += Run.OneStep;
        if (key == -Direction) _back += Run.OneStep;
    }

    internal void Land(double x)
    {
        End = x;
        Far = (End - X) * Direction;
        Where = PlaceAt(Far, Moving);
        Did = WhatYouDid();
        Hit = Fired && Math.Abs(End - Aim) <= Run.HalfPicture;
        Points = Test || Hit ? 0 : Worth(Chances[(int)Where]);
    }

    /// <summary>The less he expected you there, the more it pays. One chance in three pays 100.</summary>
    private static int Worth(double chance) =>
        (int)Math.Round(100 * Math.Log(1 / chance) / Math.Log(3), MidpointRounding.AwayFromZero);

    private Deed WhatYouDid()
    {
        if (Where == Place.On) return Deed.On;

        // If you let go at once, the legs stand before stop begins. That is no turning back.
        if (Where == Place.Back) return _back > 0 ? Deed.Back : Deed.Stop;

        var rested = _rest >= ShortestRest;
        var stopped = Moving && rested;
        var stoodStill = rested && _on + _back < ShortestPress;
        var pushed = _key == Direction ? _on : _back;
        var tooLate = _key != 0 && _held >= ShortestPress && pushed < ShortestPushInAll;

        // Whoever ran and has stopped did something in time. A key that comes too late after that doesn't count.
        if (tooLate && !stopped) return Deed.Late;
        return stopped || stoodStill ? Deed.Stop : Deed.Near;
    }
}
