// Example programs from the sdev.codes home page ("§01 — Real compiler. Right here."),
// copied verbatim from sdev-org/sdev: src/components/home/engine.ts (HOME_EXAMPLES).
import type { Edition } from '../../sdev/types';

export interface SiteExample { id: string; file: string; label: string; edition: Edition; code: string }

export const SITE_EXAMPLES: SiteExample[] = [
  { id: 'canvas', file: 'canvas.sdev', label: 'Canvas 2D', edition: 'v1', code: `canvas(360, 260)
clear("#0e1110")

stroke("#1c2320", 1)
line(180, 12, 180, 248)
line(16, 130, 344, 130)

noFill()
forge i be 0
cycle i < 24 ::
  forge angle be (i / 24) * 2 * PI
  forge x be 180 + cos(angle) * 72
  forge y be 130 + sin(angle) * 72
  ponder i % 2 equals 0 ::
    stroke("#c8ff2e", 1.4)
  ;; otherwise ::
    stroke("#1f7a5a", 1.1)
  ;;
  circle(x, y, 34)
  i be i + 1
;;

fill("#c8ff2e")
noStroke()
circle(180, 130, 7)` },
  { id: 'oce-ball', file: 'oce-causal.sdev', label: 'OCE · Canvas', edition: 'v1', code: `// 2D Canvas + OCE: discover free-fall law from observations (no hardcoded g!)
forge m be oce_create()
forge names be ["supported", "pos_z", "vel_z", "density", "x", "vx", "mass", "near"]
oce_medium(m, 3, 12)
forge ground be oce_entity(m)
forge ball be oce_entity(m)
forge w be [[0,0,0,12,0,0,0,0], [1,0,0,50,0,0,10,0], [1,180,0,50,0,0,10,0]]

oce_observe(m, w)
w[2][0] be 0
oce_intervene(m, ball, 0, 0)

canvas(360, 220)
clear("#0e1110")
stroke("#222a27", 1)
line(20, 198, 340, 198)

forge t be 0
cycle t < 6 ::
  forge v be w[2][2]
  w[2][2] be v - 10
  w[2][1] be w[2][1] + v
  oce_observe(m, w)
  forge px be 48 + t * 52
  forge py be 196 - w[2][1]
  stroke("#1f7a5a", 1.5)
  line(px, 198, px, py)
  fill("#c8ff2e")
  noStroke()
  circle(px, py, 8)
  t be t + 1
;;
speak(oce_describe(m, names))
speak("MDL footprint: " + str(floor_div(oce_mdl_bits(m), 8)) + " bytes")` },
  { id: 'pipe', file: 'pipe.sdev', label: 'Pipes |>', edition: 'v1', code: `forge suites be [
  { name: "compiler", pct: 100 },
  { name: "typecheck", pct: 100 },
  { name: "reactive", pct: 98 },
  { name: "draft", pct: 64 }
]

forge report be suites
  |> sift(s -> s.pct >= 95)
  |> each(s -> "✓ " + s.name + " (" + s.pct + "%)")
  |> weave("  ·  ")

speak(report)` },
  { id: 'no-syntax', file: 'no-syntax.sdev', label: 'No-Syntax', edition: 'nosyntax', code: `// No-Syntax sdev — write plain English or Python/JS habits.
// Click "Canonical" on the right to inspect understander.sdev's reading!
def gradeLatency(ms):
  if ms < 5:
    return "⚡ sub-5ms (" + str(ms) + " ms)"
  return "✓ nominal (" + str(ms) + " ms)"

let samples = [1.8, 3.2, 7.4, 2.6]
set total to 0

for t in samples:
  total = total + t
  print(gradeLatency(t))

let avg = total / 4
show "Mean latency = " + str(avg) + " ms"` },
  { id: 'compact-ai', file: 'sdev-ai.sdev', label: 'sdev:ai', edition: 'ai', code: `!#ai
// sdev:ai (!#ai) — deterministic low-token dialect (ai-dialect.sdev)
k LIMIT = 8
f fib(n) {
  ? n <= 1 {
    r n
  }
  r fib(n - 1) + fib(n - 2)
}

v seq = []
v i = 0
w i < LIMIT {
  seq = seq + [fib(i)]
  i += 1
}
p("Fibonacci 0..7 → " + str(seq))
p("Sum of series  → " + str(sum(seq)))` },
  { id: 'prism-v2', file: 'prism-v2.sdev', label: 'Prism v2', edition: 'v2', code: `#!sdev v2
# Prism v2 — self-hosted on the WebAssembly Seed VM
kind RuntimeNode
  to start with self name base_ms
    set self.name to name
    set self.base_ms to base_ms
    return 0
  end
  to report with self
    return self.name + " · " + str(self.base_ms) + " ms"
  end
end

kind WasmEdgeNode extends RuntimeNode
  to report with self
    return super.report() + " (zero-libc seed)"
  end
end

to make_sla_gate with limit
  return make with ms capture limit
    if ms > limit
      throw "exceeded " + str(limit) + " ms SLA (" + str(ms) + " ms)"
    end
    return limit - ms
  end
end

set edge to new WasmEdgeNode()
edge.start("sdev-seed.wasm", 2)
say "▸ " + edge.report()

set check_sla to make_sla_gate(10)
for each sample in [2, 6, 14]
  attempt
    say "  ✓ " + str(sample) + " ms OK (" + str(call check_sla(sample)) + " ms spare)"
  rescue err
    say "  ! Alert: " + err
  end
end` },
];

// Programs from the slides and from Sava's files (blink.sdev on sdev.codes).
export const SLIDE_EXAMPLES: SiteExample[] = [
  { id: 'slide5-v2', file: 'greet.sdev', label: 'Prism v2', edition: 'v2', code: `#!sdev v2
to greet with name
  return "Hi, " + name
end
say greet("Ana")` },
  { id: 'blink', file: 'blink.sdev', label: 'Arduino', edition: 'v1', code: `// Arduino Uno — classic blink, written in sdev.
board "uno" {
  conjure setup() {
    pin 13 be output
    serial begin 9600
  }

  conjure loop() {
    pin 13 write high
    serial println "ON"
    wait 500
    pin 13 write low
    serial println "OFF"
    wait 500
  }
}` },
];

// Bonus programs for "Изпрати материал" (content/push.json).
export const BONUS_EXAMPLES: SiteExample[] = [
  // sdev-org/sdev: examples/oce/arduino-temp-oce.sdev (verbatim)
  { id: 'oce-temp', file: 'arduino-temp-oce.sdev', label: 'OCE · sensor', edition: 'v1', code: `// Virtual Arduino temperature sensor + OCE automatic trend discovery
// Demonstrates how OCE turns raw sensor readings into a live predictive law
// without writing curve-fitting or regression equations by hand.

forge readings be [20, 23, 26, 29, 32, 35]
forge rule be oce_sequence_rule(readings)
forge nextTemp be oce_sequence_next(readings, rule)

speak("Virtual Arduino readings (°C): " + str(readings))
speak("OCE discovered rule: " + str(rule))
speak("Predicted next reading: " + str(nextTemp) + " °C")` },
  // From the sdev.codes home page (§02 — Editions, Prism v2 tab), verbatim
  { id: 'v2-factorial', file: 'factorial.sdev', label: 'Prism v2', edition: 'v2', code: `#!sdev v2
to factorial with n
  if n <= 1
    return 1
  end
  return n * factorial(n - 1)
end

say "10! = " + str(factorial(10))` },
  { id: 'bg-v2', file: 'prism-bg.sdev', label: 'Prism v2 · БГ', edition: 'v2', code: `#!sdev v2
нека име бъде "Ана"
кажи "Здравей, " + име
нека n бъде 1
докато n <= 3
  кажи n * 2
  нека n бъде n + 1
край` },
  { id: 'fizzbuzz-bg', file: 'fizzbuzz.sdev', label: 'FizzBuzz · БГ', edition: 'v1', code: `изкова i бъде 1
цикъл i <= 15 ::
  обмисли i % 15 equals 0 ::
    кажи("FizzBuzz")
  ;; иначе обмисли i % 3 equals 0 ::
    кажи("Fizz")
  ;; иначе обмисли i % 5 equals 0 ::
    кажи("Buzz")
  ;; иначе ::
    кажи(i)
  ;;
  i бъде i + 1
;;` },
  // Sava's graphics.sdev from sdev.codes, with fewer steps so it draws quickly on a phone
  { id: 'spiral', file: 'graphics.sdev', label: 'Turtle', edition: 'v1', code: `// Psychedelic Turtle Spiral
canvas(400, 400)
clear("#0d0d15")
turtle()

forge i be 0
cycle i < 200 ::
  pencolor(hue(i * 10))
  penwidth(1 + i * 0.02)
  forward(i * 0.7)
  right(29)
  i be i + 1
;;` },
];

export const ALL_EXAMPLES: SiteExample[] = [...SLIDE_EXAMPLES, ...SITE_EXAMPLES, ...BONUS_EXAMPLES];
