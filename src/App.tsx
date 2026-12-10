import { useEffect, useRef, useState } from "react";
import { calculateStats } from "./stats";
import type { Stats } from "./types";
import { createCardPng } from "./exportCard";

const money = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${currency} ${Math.round(n)}`;
  }
};
const cleanCopy = (text: string) =>
  text.replace(/[—–-]/g, " ").replace(/\s+/g, " ").trim();
const cardArtPath = (slide: number) =>
  `/story-0${[1, 2, 3, 4, 5, 6, 7, 4, 7][slide] ?? 7}.jpg`;
export default function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const storyRef = useRef<HTMLElement | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("yearbook_theme") === "dark" ? "dark" : "light",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [slide, setSlide] = useState(0);
  const [publicOptIn, setPublicOptIn] = useState(false);
  const [reportId, setReportId] = useState("");
  const [deleteToken, setDeleteToken] = useState("");
  const [wall, setWall] = useState<
    { revenue_band: string; order_count_band: string; personality: string }[]
  >([]);
  const [reportNotice, setReportNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const [exportUrl, setExportUrl] = useState("");
  const [exportName, setExportName] = useState("");
  const [showExportPreview, setShowExportPreview] = useState(false);
  useEffect(
    () => () => {
      if (exportUrl) URL.revokeObjectURL(exportUrl);
    },
    [exportUrl],
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("yearbook_theme", theme);
  }, [theme]);
  useEffect(() => {
    if (loading || !stats) return;
    const frame = requestAnimationFrame(() => {
      storyRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      storyRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, stats]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (let i = 2; i <= 7; i++) {
        const image = new Image();
        image.decoding = "async";
        image.src = `/story-0${i}.jpg`;
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("report");
    if (id) {
      setLoading(true);
      fetch(`/api/get-report?id=${encodeURIComponent(id)}`)
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok)
            throw new Error(data.error || "Could not load this yearbook.");
          setStats({
            ...data.stats,
            activeMonths:
              data.stats.activeMonths ?? data.stats.months?.length ?? 0,
            averageOrderValue:
              data.stats.averageOrderValue ??
              data.stats.revenue / Math.max(data.stats.orderCount, 1),
            aiStory: data.story,
            aiGenerated: data.ai_generated,
          });
          setReportId(id);
          setDeleteToken(sessionStorage.getItem(`yearbook-delete:${id}`) || "");
          setSlide(0);
        })
        .catch((e) =>
          setError(
            e instanceof Error ? e.message : "Could not load this yearbook.",
          ),
        )
        .finally(() => setLoading(false));
    }
    fetch("/api/wall")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.highlights) setWall(data.highlights);
      })
      .catch(() => {});
  }, []);
  const readFile = async (file?: File) => {
    if (!file) return;
    setError("");
    setStats(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please choose a CSV file.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setLoading(true);
    try {
      await makeStory(calculateStats(await file.text()));
      setSlide(0);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try another CSV.",
      );
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  const makeStory = async (computed: Stats) => {
    const fallbackStory = {
      personality: computed.personality,
      cards: [
        {
          title: "The year, added up",
          body: `${computed.orderCount} orders. A real year of showing up.`,
        },
        {
          title: "Your biggest month",
          body: `${computed.bestMonth.label} brought in ${money(computed.bestMonth.revenue, computed.currency)}.`,
        },
        {
          title: "The crowd favorite",
          body: `${computed.topProduct.label} stood out with ${money(computed.topProduct.revenue, computed.currency)} in sales.`,
        },
        {
          title: "When you were busiest",
          body: `${computed.busiestDay.label} was your busiest day of the week.`,
        },
        {
          title: "A moment of momentum",
          body: `Your last recorded month changed ${computed.growthMoment.changePct}% from your first.`,
        },
        { title: "A pattern worth noticing", body: computed.pattern },
        {
          title: "Your business personality",
          body: `You build like ${computed.personality.toLowerCase()}.`,
        },
        {
          title: "The months you showed up",
          body: `Sales reached people in ${computed.activeMonths} months. Your work kept finding its way into the world.`,
        },
        {
          title: "How far you came",
          body: `You turned ${computed.orderCount} orders into ${money(computed.revenue, computed.currency)} in sales. You kept going, kept creating, and made this year yours. Take a moment to feel proud.`,
        },
      ],
      closing: "You made this happen.",
    };
    setStats({ ...computed, aiStory: fallbackStory, aiGenerated: null });
    setReportNotice("");
    setReportId("");
    setDeleteToken("");
    try {
      const res = await fetch("/api/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stats: computed, fallbackStory, publicOptIn }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReportNotice(data.error || "Could not save your yearbook yet.");
        return;
      }
      setReportId(data.reportId);
      setDeleteToken(data.deleteToken);
      sessionStorage.setItem(
        `yearbook-delete:${data.reportId}`,
        data.deleteToken,
      );
      if (data.story)
        setStats({
          ...computed,
          aiStory: data.story,
          aiGenerated: Boolean(data.aiGenerated),
          personality: data.story.personality,
        });
      setReportNotice("Your report is saved and ready to share.");
    } catch {
      setReportNotice(
        "This preview is not connected to Netlify Functions. Your local story is shown, but it is not saved or shareable yet.",
      );
    }
  };
  const sample = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/sample-sales.csv");
      const csv = await r.text();
      await makeStory(calculateStats(csv));
      setSlide(0);
    } catch {
      setError("Could not load sample data. Try again.");
    } finally {
      setLoading(false);
    }
  };
  const cards = stats
    ? [
        {
          eyebrow: "THE YEAR, ADDED UP",
          headline: money(stats.revenue, stats.currency),
          text: `${stats.orderCount} orders. One very real year of showing up.`,
          accent: "01",
        },
        {
          eyebrow: "YOUR BIGGEST MONTH",
          headline: stats.bestMonth.label,
          text: `${money(stats.bestMonth.revenue, stats.currency)} came through this month.`,
          accent: "02",
        },
        {
          eyebrow: "THE CROWD FAVORITE",
          headline: stats.topProduct.label,
          text: `${money(stats.topProduct.revenue, stats.currency)} in sales made this your standout offer.`,
          accent: "03",
        },
        {
          eyebrow: "WHEN YOU WERE BUSIEST",
          headline: stats.busiestDay.label,
          text: `${stats.busiestDay.orders} orders landed on this day of the week.`,
          accent: "04",
        },
        {
          eyebrow: "A MOMENT OF MOMENTUM",
          headline: `${stats.growthMoment.changePct > 0 ? "+" : ""}${stats.growthMoment.changePct}%`,
          text: `From your first to your last recorded month. Keep that feeling.`,
          accent: "05",
        },
        {
          eyebrow: "A PATTERN WORTH NOTICING",
          headline: "Look closer.",
          text: stats.pattern,
          accent: "06",
        },
        {
          eyebrow: "YOUR BUSINESS PERSONALITY",
          headline: stats.personality,
          text: "Not a box to fit in. A little mirror for the way you build.",
          accent: "07",
        },
        {
          eyebrow: "THE MONTHS YOU SHOWED UP",
          headline: `${stats.activeMonths} months`,
          text: `Your work found its way to people in ${stats.activeMonths} months of the year.`,
          accent: "08",
        },
        {
          eyebrow: "HOW FAR YOU CAME",
          headline: "Look at you.",
          text: `You turned ${stats.orderCount} orders into ${money(stats.revenue, stats.currency)} in sales. You kept going, kept creating, and made this year yours. Take a moment to feel proud.`,
          accent: "09",
        },
      ]
    : [];
  const downloadCurrentCard = async () => {
    if (!stats || !cards[slide]) return;
    setExporting(true);
    setExportNotice("");
    try {
      const blob = await createCardPng({
        imageUrl: cardArtPath(slide),
        year: "2026",
        page: slide + 1,
        total: cards.length,
        eyebrow: cleanCopy(
          stats.aiStory?.cards[slide]?.title ?? cards[slide].eyebrow,
        ),
        headline: cleanCopy(cards[slide].headline),
        body: cleanCopy(stats.aiStory?.cards[slide]?.body ?? cards[slide].text),
        closing: cleanCopy(stats.aiStory?.closing ?? "You made this happen."),
      });
      const url = URL.createObjectURL(blob);
      setExportUrl(url);
      setExportName(`yearbook_card_${String(slide + 1).padStart(2, "0")}.png`);
      setExportNotice("Your image is ready. Use the save link below.");
    } catch (e) {
      setExportNotice(
        e instanceof Error ? e.message : "Could not export this card.",
      );
    } finally {
      setExporting(false);
    }
  };
  const next = (n: number) => {
    setSlide(Math.max(0, Math.min(cards.length - 1, n)));
    setExportUrl("");
    setExportNotice("");
    setShowExportPreview(false);
  };
  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#">
          <img src="/yearbook-mark.png" alt="" />
          <span>yearbook</span>
        </a>
        <div className="topbar-actions">
          <a href="#about" className="toplink">
            Every milestone counts ↗
          </a>
          <button
            className={`theme-toggle ${theme}`}
            type="button"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
            aria-pressed={theme === "dark"}
          >
            <span className="toggle-track">
              <span className="toggle-sun">☀</span>
              <span className="toggle-moon">☾</span>
              <span className="toggle-thumb" />
            </span>
          </button>
        </div>
      </header>
      <section className="hero" id="about">
        <div className="hero-copy">
          <div className="kicker">
            <span className="sun">✳</span> HOLIDAY EDITION • EVERY MILESTONE
            COUNTS
          </div>
          <h1>
            Look what
            <br />
            you <i>made</i> happen.
          </h1>
          <p className="intro">
            As the year winds down, every sale, late night, and quiet win
            deserves its moment. Drop in your sales CSV, and we’ll turn your
            2026 milestones into a holiday keepsake worth celebrating.
          </p>
          <div className="actions">
            <button
              className="button primary"
              onClick={() => inputRef.current?.click()}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner" /> Finding your story…
                </>
              ) : (
                <>
                  Celebrate your milestones <span aria-hidden="true">↗</span>
                </>
              )}
            </button>
            <button
              className="button secondary"
              onClick={sample}
              disabled={loading}
            >
              Try sample data <span aria-hidden="true">↗</span>
            </button>
          </div>
          <label className="wall-optin">
            <input
              type="checkbox"
              checked={publicOptIn}
              onChange={(e) => setPublicOptIn(e.target.checked)}
            />{" "}
            Include an anonymous highlight on the public wall
          </label>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => readFile(e.target.files?.[0])}
          />
          {error && (
            <div role="alert" className="error">
              <b>Couldn’t read that file.</b>
              <br />
              {error}
            </div>
          )}
          {reportId ? (
            <p className="privacy">
              <span>0</span> CSV is parsed in your browser; raw rows aren’t
              saved. Aggregated stats and story are stored for your share link.
              Delete them anytime. Wall sharing is optional.
            </p>
          ) : null}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-a" />
          <div className="orbit orbit-b" />
          <div className="sun-disc">
            <span>✳</span>
          </div>
          <div className="art-caption">
            A YEAR OF
            <br />
            MAKING IT REAL
          </div>
          <div className="spark s1">✦</div>
          <div className="spark s2">✳</div>
          <div className="art-note">
            2026
            <br />
            IN REVIEW
          </div>
        </div>
      </section>
      {stats && (
        <section
          ref={storyRef}
          tabIndex={-1}
          className="story"
          aria-label="Your year in review"
        >
          <div className="story-head">
            <div>
              <div className="kicker">YOUR YEARBOOK IS HERE</div>
              <h2>
                Every number has
                <br />a <i>little story.</i>
              </h2>
            </div>
            <div className="story-count">
              {String(slide + 1).padStart(2, "0")}{" "}
              <span>/ {String(cards.length).padStart(2, "0")}</span>
            </div>
          </div>
          <div className="deck">
            <button
              className="arrow left"
              onClick={() => next(slide - 1)}
              disabled={slide === 0}
              aria-label="Previous card"
            >
              ←
            </button>
            <article className={`story-card art-${slide}`} key={slide}>
              <img
                className="card-art"
                src={cardArtPath(slide)}
                alt=""
                aria-hidden="true"
              />
              <div className="card-top">
                <span>YEARBOOK · 2026</span>
                <span>{cards[slide].accent} / 09</span>
              </div>
              <div className="card-center">
                <div className="card-eyebrow">
                  {cleanCopy(
                    stats.aiStory?.cards[slide]?.title ?? cards[slide].eyebrow,
                  )}
                </div>
                <h3>{cleanCopy(cards[slide].headline)}</h3>
                <p>
                  {cleanCopy(
                    stats.aiStory?.cards[slide]?.body ?? cards[slide].text,
                  )}
                </p>
              </div>
              <div className="card-bottom">
                <span>YOU MADE THIS.</span>
                <span className="asterisk">✳</span>
              </div>
            </article>
            <button
              className="arrow right"
              onClick={() => next(slide + 1)}
              disabled={slide === cards.length - 1}
              aria-label="Next card"
            >
              →
            </button>
          </div>
          <div className="dots" role="tablist" aria-label="Story cards">
            {cards.map((_, i) => (
              <button
                key={i}
                onClick={() => next(i)}
                className={i === slide ? "active" : ""}
                aria-label={`Show card ${i + 1}`}
                aria-selected={i === slide}
              />
            ))}
          </div>
          <p className="swipe-hint">Tap the arrows or dots to turn the page.</p>
          <div className="report-tools">
            <button
              className="button primary"
              onClick={downloadCurrentCard}
              disabled={exporting}
            >
              {exporting ? "Preparing your card…" : "Save holiday card"}
            </button>
            {exportUrl && (
              <>
                <a
                  className="button secondary"
                  href={exportUrl}
                  download={exportName}
                >
                  Save PNG
                </a>
                <button
                  className="text-button"
                  onClick={() => setShowExportPreview((v) => !v)}
                >
                  {showExportPreview ? "Hide image" : "Preview image"}
                </button>
              </>
            )}
            {reportId && (
              <button
                className="button secondary"
                onClick={async () => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("report", reportId);
                  try {
                    await navigator.clipboard.writeText(url.toString());
                    setReportNotice("Share link copied.");
                  } catch {
                    setReportNotice(url.toString());
                  }
                }}
              >
                Copy share link ↗
              </button>
            )}
            {reportId && deleteToken && (
              <button
                className="text-button"
                onClick={async () => {
                  if (!confirm("Permanently delete this report?")) return;
                  const res = await fetch("/api/delete-report", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: reportId, deleteToken }),
                  });
                  if (res.ok) {
                    sessionStorage.removeItem(`yearbook-delete:${reportId}`);
                    setStats(null);
                    setReportId("");
                    setDeleteToken("");
                    setReportNotice("Your report was deleted.");
                  } else
                    setReportNotice("Could not delete this report. Try again.");
                }}
              >
                Delete report
              </button>
            )}
          </div>
          {exportNotice && (
            <p className="report-notice" role="status">
              {exportNotice}
            </p>
          )}
          {reportNotice && (
            <p className="report-notice" role="status">
              {reportNotice}
            </p>
          )}
          {exportUrl && showExportPreview && (
            <div className="export-preview">
              <div className="export-preview-head">
                <span>PNG image preview</span>
                <button
                  className="text-button"
                  onClick={() => setShowExportPreview(false)}
                >
                  Close
                </button>
              </div>
              <img src={exportUrl} alt={`Preview of story card ${slide + 1}`} />
              <p>
                On a phone, press and hold the image to save it. On a computer,
                right click and choose Save image.
              </p>
            </div>
          )}
        </section>
      )}
      {wall.length > 0 && (
        <section className="wall">
          <div className="kicker">THE COMMUNITY PAGE</div>
          <h2>
            Little sparks,
            <br />
            <i>from everywhere.</i>
          </h2>
          <p className="wall-intro">
            Anonymous snapshots shared with permission. No names, products, or
            raw sales data.
          </p>
          <div className="wall-grid">
            {wall.slice(0, 6).map((item, i) => (
              <article className="wall-card" key={i}>
                <span className="wall-icon">✳</span>
                <b>{item.personality}</b>
                <small>
                  {item.order_count_band} orders · {item.revenue_band} revenue
                </small>
              </article>
            ))}
          </div>
        </section>
      )}
      <footer>
        <span className="footer-brand">
          <img src="/yearbook-mark.png" alt="" />
          <strong>yearbook</strong>
        </span>
        <span>Made for the ones who make things.</span>
        <span>© 2026 YEARBOOK</span>
      </footer>
    </main>
  );
}
