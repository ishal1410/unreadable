namespace Unreadable;

/// <summary>
/// How he reads you. He has sixteen ideas of what you will do, and each counts what you did in times like this one.
/// The better an idea has foreseen you, the more he trusts it.
/// </summary>
internal class Reader(IReadOnlyList<Shot> shots)
{
    private const int Places = 3;

    /// <summary>How many shots he looks back, and how many keys when he listens for a rhythm.</summary>
    private const int ShotsBack = 12, KeysBack = 12;

    /// <summary>How much he trusts an idea at the start, and how much he always doubts all of them.</summary>
    private const double FirstTrust = 0.05, Doubt = 0.2;

    /// <summary>What every place counts before he has seen you there.</summary>
    private const double Unseen = 0.5;

    /// <summary>What is left of the old memories after each new one.</summary>
    private const double Memory = 0.95;

    /// <summary>How many keys before the last one he compares to find out when your hands did the same.</summary>
    private const int KeysCompared = 3;

    /// <summary>What counts as the difference when there is no key so far back to compare with.</summary>
    private const double Unheard = 0.9;

    /// <summary>The chance he wants, how much less after each shot without a picture, and the least.</summary>
    private const double WantedChance = 0.5, LessEachTime = 0.05, LeastChance = 0.36;

    /// <summary>After so many shots in a row without a picture he takes one anyway.</summary>
    private const int LongestWait = 5;

    /// <summary>How many of your last ends in a place he remembers.</summary>
    private const int EndsKept = 4;

    /// <summary>How far the middle of his photo stays inside both ends of a place.</summary>
    private const double Margin = 92;

    /// <summary>Moving or standing, you do what you mostly do then.</summary>
    private readonly Idea _often = new();

    /// <summary>After the same place you do the same.</summary>
    private readonly Idea _after = new();

    /// <summary>You answer the same way when he had you at that place, or when he hadn't.</summary>
    private readonly Idea _answer = new();

    /// <summary>You do again what you did one shot ago, or two, or three, up to twelve.</summary>
    private readonly Idea[] _again = [.. Enumerable.Range(0, ShotsBack).Select(_ => new Idea())];

    /// <summary>Your hands go on in their rhythm.</summary>
    private readonly Idea _rhythm = new();

    /// <summary>What the ideas said at the last warning. When its shot lands he learns which were right.</summary>
    private readonly List<Opinion> _opinions = [];

    /// <summary>Which key was down from when on, by the clock of your hands. That one never stands still.</summary>
    private readonly List<(double At, int Key)> _keys = [(0, 0)];
    private double _now;

    /// <summary>In the order in which he adds them up.</summary>
    private IEnumerable<Idea> Ideas => [_often, _after, _answer, .. _again, _rhythm];

    /// <summary>The place your rhythm led to at the last warning, or null when he heard none.</summary>
    public Place? RhythmLedTo { get; private set; }

    public void Hear(int key)
    {
        _now += Run.OneStep;
        if (key != _keys[^1].Key) _keys.Add((_now, key));
    }

    public double[] Chances(bool moving, int direction, double speed)
    {
        AskAll(moving, direction, speed);

        // Added from left to right in the order of the ideas, his doubt last. Two chances can be equal up to the last
        // digit, and then another order would turn his guess round.
        var all = 0.0;
        foreach (var idea in Ideas) all += idea.Trust;
        all += Doubt;
        var spoke = 0.0;
        foreach (var opinion in _opinions) spoke += opinion.Idea.Trust;

        return [Chance(Place.On), Chance(Place.Stop), Chance(Place.Back)];

        double Chance(Place place)
        {
            var chance = 0.0;
            foreach (var opinion in _opinions) chance += opinion.Idea.Trust * opinion.Gives(place) / all;

            // His doubt and the ideas that said nothing speak for all places alike.
            return chance + (all - spoke) / all / Places;
        }
    }

    public void Learn(Place where)
    {
        foreach (var opinion in _opinions) opinion.Learn(where);
    }

    public bool IsSure(double chance)
    {
        var without = shots.Reverse().TakeWhile(shot => !shot.Fired).Count();
        return without >= LongestWait || chance >= Math.Max(WantedChance - LessEachTime * without, LeastChance);
    }

    /// <summary>Where he expects you in a place: its middle and your last ends there, on average.</summary>
    public double Middle(Place place, bool moving)
    {
        var (from, to) = Shot.Range(place, moving);
        var ends = shots.Where(shot => shot.Moving == moving && shot.Where == place).TakeLast(EndsKept);
        var middle = ends.Select(shot => shot.Far).Prepend((from + to) / 2).Average();
        return Math.Clamp(middle, from + Margin, to - Margin);
    }

    /// <summary>His sixteen ideas: which one, what makes a time like this one, and the place it counts from.</summary>
    private void AskAll(bool moving, int direction, double speed)
    {
        var last = shots.Count > 0 ? shots[^1] : null;
        RhythmLedTo = Rhythm(moving, direction, speed);
        var known = Math.Min(ShotsBack, shots.Count);
        _opinions.Clear();

        Ask(_often, new Moment(Moving: moving), Place.On);
        if (last != null) Ask(_after, new Moment(Moving: moving, Last: last.Where), Place.On);
        if (last != null) Ask(_answer, new Moment(Last: last.Where, Hit: last.Hit), Place.On);
        for (var ago = 1; ago <= known; ago++) Ask(_again[ago - 1], new Moment(), shots[^ago].Where);
        if (RhythmLedTo != null) Ask(_rhythm, new Moment(), RhythmLedTo.Value);
    }

    private void Ask(Idea idea, Moment likeThis, Place from)
    {
        idea.Counts.TryAdd(likeThis, new double[Places]);
        _opinions.Add(new Opinion(idea, idea.Counts[likeThis], from));
    }

    /// <summary>The place your rhythm leads to, or null when he hears none.</summary>
    private Place? Rhythm(bool moving, int direction, double speed)
    {
        var round = RoundOfRhythm();
        if (round == null) return null;

        const double step = 1.0 / 60;
        var x = 0.0;
        for (var ahead = 0.0; ahead < Run.WarningToShot; ahead += step)
        {
            // Your hands haven't played this yet, so he takes what they did whole rounds earlier.
            // One round after the other, because the last digit can decide which key that was.
            var at = _now + ahead;
            while (at > _now) at -= round.Value;
            (x, speed) = Run.Walk(x, speed, _keys.FindLast(key => key.At <= at).Key, step);
        }
        return Shot.PlaceAt(x * direction, moving);
    }

    /// <summary>How long one round of your rhythm lasts: since your keys were most like now, if ever.</summary>
    private double? RoundOfRhythm()
    {
        var last = _keys.Count - 1;
        var (found, smallest) = (0, double.PositiveInfinity);

        // Backwards, because the later of two equal ones counts. Number 0 is no key of yours.
        for (var earlier = last - 1; earlier >= Math.Max(1, last - KeysBack); earlier--)
        {
            if (_keys[earlier].Key != _keys[last].Key) continue;

            var difference = Difference(earlier, last);
            if (difference < smallest) (found, smallest) = (earlier, difference);
        }
        return found == 0 ? null : _keys[last].At - _keys[found].At;
    }

    /// <summary>How differently the keys before were held, and how much longer the last one is down already.</summary>
    private double Difference(int earlier, int last)
    {
        var difference = 0.0;
        for (var before = 1; before <= KeysCompared; before++)
        {
            difference += earlier - before > 0 ? Math.Abs(Held(last - before) - Held(earlier - before)) : Unheard;
        }
        return difference + Math.Max(0, Held(last) - Held(earlier));
    }

    /// <summary>How long a key was down. The last one still is.</summary>
    private double Held(int number) => (number + 1 < _keys.Count ? _keys[number + 1].At : _now) - _keys[number].At;

    /// <summary>What has to be the same for a time to be like this one. What isn't named doesn't matter.</summary>
    private record struct Moment(bool? Moving = null, Place? Last = null, bool? Hit = null);

    /// <summary>It counts what you did for each kind of time by itself.</summary>
    private class Idea
    {
        public double Trust { get; set; } = FirstTrust;
        public Dictionary<Moment, double[]> Counts { get; } = [];
    }

    /// <summary>
    /// What an idea says at a warning. Its counts begin at the place it counts from.
    /// So it also notices when you always take the place next to the one from before.
    /// </summary>
    private record Opinion(Idea Idea, double[] Counts, Place From)
    {
        public double Gives(Place place) =>
            (Counts[Number(place)] + Unseen) / (Counts[0] + Counts[1] + Counts[2] + Places * Unseen);

        /// <summary>An idea that gave your place more than one part in three is trusted more from now on.</summary>
        public void Learn(Place where)
        {
            // What it gave comes first. The other way round the last digit is off, and a guess can hang on that one.
            Idea.Trust *= Places * Gives(where);
            for (var i = 0; i < Places; i++) Counts[i] *= Memory;
            Counts[Number(where)]++;
        }

        /// <summary>The place it counts from is number 0, the next one 1, the one after 2.</summary>
        private int Number(Place place) => (place - From + Places) % Places;
    }
}
