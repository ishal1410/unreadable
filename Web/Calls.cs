using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;

namespace Unreadable;

/// <summary>The only border between the page and the rules.</summary>
[SupportedOSPlatform("browser")]
public static partial class Calls
{
    /// <summary>rules.js names these numbers by their place, so their order has to stay.</summary>
    [JSExport]
    public static double[] Constants() =>
    [
        Run.WarningToShot,
        Run.HalfPicture,
        Run.TopSpeed,
        Run.Length,
        Run.TestShots,
        Card.UnreadFrom,
        Card.UnreadableFrom,
        Run.FirstPause,
    ];
}
