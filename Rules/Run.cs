namespace Unreadable;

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
}
