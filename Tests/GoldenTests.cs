using System.Text.Json;

namespace Unreadable;

/// <summary>Forty runs, recorded before this repo began. The rules in C# have to play them the same.</summary>
public class GoldenTests
{
    [Fact(DisplayName = "The file holds forty runs with 33 shots each and a card")]
    public void FileHoldsFortyRuns()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "golden.json");
        using var golden = JsonDocument.Parse(File.ReadAllText(path));
        var runs = golden.RootElement.EnumerateArray().ToList();

        Assert.Equal(40, runs.Count);
        Assert.All(runs, run =>
        {
            Assert.Equal(33, run.GetProperty("beats").GetArrayLength());
            Assert.Equal(JsonValueKind.String, run.GetProperty("card").GetProperty("word").ValueKind);
        });
    }
}
