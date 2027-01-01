using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;

namespace Unreadable;

/// <summary>
/// The only border between the page and the rules. rules.js names every number and every text by its place, so their
/// order has to stay. Yes is 1 and no is 0.
/// </summary>
[SupportedOSPlatform("browser")]
public static partial class Calls
{
    /// <summary>The page plays several runs at once, so it says which one it means.</summary>
    private static readonly Dictionary<int, Run> Runs = [];

    /// <summary>No number is given twice. So asking for a dropped run is an error, never somebody else's run.</summary>
    private static int _lastNumber;

    [JSExport]
    public static double[] Constants() =>
    [
        Run.WarningToShot,
        Run.HalfPicture,
        Run.TopSpeed,
        Run.Length,
        Run.TestShots,
        Unreadable.Card.UnreadFrom,
        Unreadable.Card.UnreadableFrom,
        Run.FirstPause
    ];

    [JSExport]
    public static int NewRun(double startsAt)
    {
        Runs.Add(++_lastNumber, new Run(startsAt));
        return _lastNumber;
    }

    /// <summary>Only numbers, because the page asks 120 times a second for each run.</summary>
    [JSExport]
    public static double[] Step(int run, int key)
    {
        var played = Runs[run];
        var happened = played.Step(key);
        return
        [
            (int)happened,
            played.Time,
            played.X,
            played.Speed,
            played.Direction,
            played.Points,
            played.Pause,
            played.NextWarning,
            OneOrZero(played.Over)
        ];
    }

    /// <summary>The last seven are 0 until the shot has landed.</summary>
    [JSExport]
    public static double[] Shot(int run)
    {
        // The page asks only after a warning, so there is one.
        var shot = Runs[run].Latest!;
        return
        [
            shot.Time,
            shot.X,
            shot.Direction,
            OneOrZero(shot.Moving),
            .. shot.Chances,
            (int)shot.Guess,
            OneOrZero(shot.Sure),
            OneOrZero(shot.Test),
            OneOrZero(shot.Fired),
            .. shot.Middles,
            shot.Aim,
            shot.End,
            shot.Far,
            (int)shot.Where,
            (int)shot.Did,
            OneOrZero(shot.Late),
            OneOrZero(shot.Hit),
            shot.Points
        ];
    }

    [JSExport]
    public static string[] Card(int run)
    {
        var card = new Card(Runs[run]);
        return [card.Word, $"{card.Points}", $"{card.Sharp}", $"{card.Taken}", .. card.Sentences];
    }

    [JSExport]
    public static void Drop(int run) => Runs.Remove(run);

    private static int OneOrZero(bool yes) => yes ? 1 : 0;
}
