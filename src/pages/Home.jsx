import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import api from "../api/axios";
import { curate, storefrontList } from "../utils/catalog";
import { getImageUrl, cardFallback } from "../utils/image";
import { useReveal, useTilt } from "../hooks/useReveal";
import ProductCard from "../components/ProductCard";
import QuickView from "../components/QuickView";
import { GridSkeleton } from "../components/Loader";

// Hero reel: one collection per slide, auto-changing (pauses on hover/tap).
//
// `pos` is the object-position focal point, set per photo after measuring each
// one. Every source here is a different shape, and a plain "top center" crop
// threw away 20-35% of the frame — that's what was cutting heads off:
//   hero-twirl      692x803  (0.86) head at ~20%  → keep a little headroom
//   house-bandhej  1189x1280 (0.93) head at ~29%  → sit just under the top
//   house-threads   895x1280 (0.70) head at ~26%  → tall photo, bias downwards
//   house-colors   1080x1064 (1.02) ~square      → centre
//   cat-couple      853x1280 (0.67) heads at ~12% → barely crop the top
//   house-acc      1280x960  (1.33) landscape    → centre
const HERO_SLIDES = [
  { img: "/hero-twirl.jpg", fallback: "/demo-1.jpg", pos: "50% 22%", tag: "New drop", title: "Twirl-tested lehengas", sub: "Festive fits that move with you", to: "/collections" },
  { img: "/house-bandhej.jpg", fallback: "/img3.jpeg", pos: "50% 18%", tag: "New launch 🎉", title: "Bandhej — The Sheer Edit", sub: "Hand-tied dots, sheer drapes", to: "/collections/bandhani" },
  { img: "/house-threads.jpg", fallback: "/threads of aura.png", pos: "50% 25%", tag: "Collection", title: "The Threads of Aura", sub: "Everyday luxe, woven by hand", to: "/collections/threads-of-aura" },
  { img: "/house-colors.png", fallback: "/colors of aura.png", pos: "50% 50%", tag: "Collection", title: "The Colors of Aura", sub: "Nine festive moods, endless colour", to: "/collections/colors-of-aura" },
  { img: "/cat-couple.jpg", fallback: "/demo-2.jpg", pos: "50% 8%", tag: "Couple", title: "Matchy, but make it fashion", sub: "His & her festive sets", to: "/collections?category=couple" },
  { img: "/house-acc.jpg", fallback: "/cat-acc.jpg", pos: "50% 50%", tag: "Accessories", title: "The finishing touch", sub: "Jhumkas, juttis & side-ups", to: "/collections?category=accessories" },
];

/* ---------------- HERO: split layout — text can NEVER cover faces ---------------- */
const Hero = () => {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = HERO_SLIDES[slide];

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), 4600);
    return () => clearInterval(t);
  }, [paused]);

  return (
    <section className="hero-split">
      <div className="hs-text">
        <p className="hero-kicker"><i /> run by 3 friends who agree on nothing — except good clothes</p>
        <h1 className="hs-title">
          <span className="line">BORN TO</span>
          <span className="line pink">STAND OUT<span className="bang">!!</span></span>
        </h1>
        <p className="hs-sub">Festive fashion that moves with you — twirl-tested lehengas, co-ords & statements in full Chatakh colour.</p>
        <div className="hero-ctas">
          <Link to="/collections" className="btn-primary">Explore the Edit <span>→</span></Link>
          <Link to="/collections/bandhani" className="btn-outline">Bandhej Edit →</Link>
        </div>
        <div className="hs-meta">
          <span>✦ 4.9 loved by 2k+ shoppers</span>
          <span>✦ Ships across India</span>
        </div>
      </div>

      <div
        className="hs-photo"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        {HERO_SLIDES.map((s, i) => (
          <div key={s.img} className={`hero-slide ${i === slide ? "on" : ""}`} aria-hidden={i !== slide}>
            <img
              className="hero-slide-img"
              src={s.img}
              alt={s.title}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              style={{ objectPosition: s.pos }}
              onError={(e) => {
                const el = e.currentTarget;
                if (el.dataset.fb) return;
                el.dataset.fb = "1";
                el.src = s.fallback;
              }}
            />
          </div>
        ))}
        <span className="hero-slide-scrim" aria-hidden="true" />

        <div className="hero-dots" role="tablist" aria-label="Collections">
          {HERO_SLIDES.map((s, i) => (
            <button
              key={s.img}
              role="tab"
              aria-selected={i === slide}
              aria-label={s.title}
              className={i === slide ? "on" : ""}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>

        <Link to={current.to} key={slide} className="hero-slide-cap" aria-label={`Shop ${current.title}`}>
          <span className="hsc-tag">{current.tag}</span>
          <b>{current.title}</b>
          <em>{current.sub}</em>
          <span className="hsc-go">Shop this →</span>
        </Link>

        <span className="hero-sticker s1">✦ new drop</span>
        <span className="hero-sticker s2">{current.tag}</span>

        {/* The trio — overlapping the split, deliberately crooked */}
        <a href="#about" className="hero-trio" aria-label="Meet the founders">
          <img
            src="/owners-trio.jpg"
            alt="The three friends behind Chatakh"
            loading="eager"
            decoding="async"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/IMG_8301.png"; }}
          />
          <span className="hero-trio-cap">us, prolly arguing about whose idea's better ↓</span>
          <span className="tape t1" />
        </a>

        <a href="#featured" className="scroll-cue" aria-label="Scroll down">
          <b /><small>scroll</small>
        </a>
      </div>
    </section>
  );
};

/* ---------------- FEATURED: image-changing animation ---------------- */
const Featured = ({ products, link, onQuickView }) => {
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [resumeAt, setResumeAt] = useState(0);
  const touchStart = useRef(null);
  const canHover = useRef(typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches);
  const [ref, visible] = useReveal();
  const list = products;
  const len = list.length;

  useEffect(() => {
    const t = setInterval(() => {
      if (paused || Date.now() < resumeAt) return;
      setTick((v) => v + 1);
    }, 2800);
    return () => clearInterval(t);
  }, [paused, resumeAt]);

  const goTo = (i) => {
    setTick(((i % len) + len) % len);
    setResumeAt(Date.now() + 5000);
  };
  const nudge = (dir) => goTo(tick + dir);
  const onTouchStart = (e) => {
    const t0 = e.touches[0];
    touchStart.current = { x: t0.clientX, y: t0.clientY };
  };
  const onTouchEnd = (e) => {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) nudge(dx < 0 ? 1 : -1);
  };

  // rotate: 3 visible; CENTER card = tick so serial & active dot always match
  const visible3 = [-1, 0, 1].map((k) => ({ pos: k + 1, idx: (tick + k + len) % len }));
  const activeName = list[tick % len]?.name || "Featured";
  const dotCount = len;

  return (
    <section id="featured" ref={ref} className={`section featured reveal ${visible ? "revealed" : ""}`}>
      <div className="sec-head">
        <p className="eyebrow">✦ Fresh off the karigar's table</p>
        <h2>Featured <em>Collection</em></h2>
        <p className="sec-sub">Watch it change — a living window into what's hot right now.</p>
      </div>

      <div
        className="feat-stage"
        onMouseEnter={() => { if (canHover.current) setPaused(true); }}
        onMouseLeave={() => { if (canHover.current) setPaused(false); }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {visible3.map(({ pos, idx }) => {
          const p = list[idx];
          return (
            <div
              key={`${p._id}-${pos}`}
              className={`feat-card pos-${pos}`}
              role="button"
              tabIndex={0}
              aria-label={`Quick view ${p.name}`}
              onClick={() => onQuickView?.(p)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onQuickView?.(p); } }}
            >
              <img src={getImageUrl(p.images?.[0])} alt={p.name} onError={(e) => { const el = e.currentTarget; el.onerror = null; el.src = cardFallback(p._id); }} />
              <span className="feat-num">{String(idx + 1).padStart(2, "0")}</span>
              <div className="feat-cap">
                <b>{p.name}</b>
                <span>₹{p.price}</span>
              </div>
            </div>
          );
        })}
        <button className="feat-arrow l" aria-label="Previous look" onClick={() => nudge(-1)}>‹</button>
        <button className="feat-arrow r" aria-label="Next look" onClick={() => nudge(1)}>›</button>
        <div className="feat-dots" role="tablist" aria-label="Featured looks">
          {list.slice(0, dotCount).map((p, i) => (
            <button
              key={p._id}
              role="tab"
              aria-selected={i === tick % dotCount}
              aria-label={`Show ${p.name}`}
              className={i === tick % dotCount ? "on" : ""}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      </div>

      <div className="feat-pill-row">
        <Link to={link || "/collections/threads-of-aura"} className="feat-pill">{activeName} →</Link>
      </div>
    </section>
  );
};

/* ---------------- THREE FRIENDS story + 3D ---------------- */
// The trio group photo (public/owners-trio.jpg, compressed from IMG_8301.png).
// To swap it later, just replace that one file — no code change needed.
const TRIO = { src: "/owners-trio.jpg", fallback: "/IMG_8301.png", last: "/img1.jpeg" };

const trioImg = (cls) => (
  <img
    className={cls}
    src={TRIO.src}
    alt="The three friends behind Chatakh"
    loading="lazy"
    decoding="async"
    onError={(e) => {
      const el = e.currentTarget;
      el.onerror = null;
      el.src = TRIO.fallback;
      el.onerror = () => { el.src = TRIO.last; };
    }}
  />
);

const Story = () => {
  const [ref, visible] = useReveal();
  const tilt = useTilt(12);
  return (
    <section id="about" ref={ref} className={`section story reveal ${visible ? "revealed" : ""}`}>
      <div className="story-grid">
        <div className="story-copy">
          <p className="eyebrow">✦ Our origin story</p>
          <h2>Three Friends,<br /><em>One Little Dream</em></h2>
          <p>Three personalities, three very different ways of seeing the world — and somehow, all making sense in one place. One is calm, one is chaotic, one is probably changing the plan five minutes before it happens.</p>
          <p>But somewhere between the disagreements, the laughs, the random ideas, and the "wait, what if we did this?" moments — <b>Chatakh was born</b>.</p>
          <p className="dim">It's a space for everything we love — fashion, creativity, culture, colour, self-expression and all the wonderfully random things in between. We make, experiment, mess up, start again, and turn our differences into something unmistakably Chatakh.</p>
          <div className="story-friends">
            <span className="friend f1">☾ the calm one</span>
            <span className="friend f2">✸ the chaotic one</span>
            <span className="friend f3">❀ the plan-changer</span>
          </div>
        </div>
        <div ref={tilt} className="trio-frame tilt">
          {trioImg()}
          <p className="trio-cap">us, prolly arguing about whose idea's better</p>
          <span className="tape t1" /><span className="tape t2" />
          <span className="trio-doodle">↩ real humans, promise</span>
          <span className="story-badge">✦ the humans behind the chaos</span>
        </div>
      </div>
    </section>
  );
};

/* ---------------- INSTAGRAM marquee ---------------- */
const Insta = () => (
  <section className="section insta">
    <div className="sec-head">
      <p className="eyebrow light">◍ @chatakh_ on Instagram</p>
      <h2 className="light">Come say hi, <em>stay for the BTS</em></h2>
    </div>
    <div className="marquee">
      <div className="marquee-track">
        {[0, 1].map((k) => (
          <div key={k} className="marquee-set" aria-hidden={k === 1}>
            {[...Array(10)].map((_, i) => (
              <a key={i} href="https://www.instagram.com/chatakh_" target={k === 0 ? "_blank" : undefined} rel="noreferrer" tabIndex={k === 1 ? -1 : undefined} className="insta-tile">
                <img src={`/bts-${i + 1}.jpg`} alt={`Chatakh BTS ${i + 1}`} loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `/demo-${(i % 6) + 1}.jpg`; }} />
                <span>◍ BTS Diaries</span>
              </a>
            ))}
          </div>
        ))}
      </div>
    </div>
    <a className="btn-light" href="https://www.instagram.com/chatakh_" target="_blank" rel="noreferrer">Follow @chatakh_ ◍</a>
  </section>
);

/* ---------------- SHOP BY CATEGORY: colour-changing ---------------- */
const CATS = [
  { value: "men", label: "Men", note: "Bandhgalas to breezy kurtas", img: "/cat-men.jpg", fallback: "/demo-2.jpg", pos: "50% 18%", to: "/collections?category=men", c: "#00aeb2" },
  { value: "women", label: "Women", note: "Lehengas, co-ords & more", img: "/cat-women.jpg", fallback: "/demo-5.jpg", pos: "50% 10%", to: "/collections?category=women", c: "#ec0080" },
  { value: "couple", label: "Couple", note: "Matchy-matchy, but make it fashion", img: "/cat-couple.jpg", fallback: "/demo-1.jpg", pos: "50% 8%", to: "/collections?category=couple", c: "#ffb300" },
  { value: "unisex", label: "Unisex", note: "One rack, zero rules", img: "/cat-unisex.jpg", fallback: "/demo-4.jpg", pos: "50% 20%", to: "/collections?category=unisex", c: "#0ea5e9" },
  { value: "accessories", label: "Accessories", note: "The cherry on top", img: "/cat-acc.jpg", fallback: "/img2.jpeg", pos: "62% 42%", to: "/collections?category=accessories", c: "#7c3aed" },
];

const ShopByCat = () => {
  const [ref, visible] = useReveal();

  // Direct DOM writes — buttery blush with zero re-renders.
  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };
  const setGlow = (c) => ref.current?.style.setProperty("--mc", c);

  return (
    <section
      ref={ref}
      className={`section cats reveal ${visible ? "revealed" : ""}`}
      onMouseMove={onMove}
    >
      <div className="sec-head">
        <p className="eyebrow">✦ Pick your player</p>
        <h2>Shop by <em>Category</em></h2>
        <p className="sec-sub">Move your cursor around — this section blushes with you.</p>
      </div>
      <div className="cat-grid">
        {CATS.map((c) => (
          <Link key={c.value} to={c.to} className="cat-card" onMouseEnter={() => setGlow(c.c)}>
            <div className="cat-media"><img src={c.img} alt={c.label} loading="lazy" style={{ objectPosition: c.pos }} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = c.fallback; }} /></div>
            <div className="cat-info">
              <h3>{c.label}</h3>
              <p>{c.note}</p>
              <span style={{ "--cc": c.c }} className="cat-go">Shop {c.label} →</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

/* ---------------- EXPLORE THE HOUSE: four collections, jharokha arches ---------------- */
const HOUSE = [
  { name: "The Threads of Aura", tag: "Collection", img: "/house-threads.jpg", fallback: "/threads of aura.png", to: "/collections/threads-of-aura" },
  { name: "The Colors of Aura", tag: "Collection", img: "/house-colors.png", fallback: "/colors of aura.png", to: "/collections/colors-of-aura" },
  { name: "Accessories", tag: "Accessories", img: "/house-acc.jpg", fallback: "/cat-acc.jpg", to: "/collections/accessories" },
  { name: "Bandhej - The Sheer Edit", tag: "New Launch 🎉", img: "/house-bandhej.jpg", fallback: "/img3.jpeg", to: "/collections/bandhani" },
];

const ExploreHouse = () => {
  const [ref, visible] = useReveal();
  return (
    <section ref={ref} className={`section house reveal ${visible ? "revealed" : ""}`}>
      <div className="sec-head">
        <p className="eyebrow">✦ teeno apni jagah</p>
        <h2>Explore the <em>House</em></h2>
      </div>
      <div className="arch-row">
        {HOUSE.map((c, i) => (
          <Link key={c.name} to={c.to} className={`arch arch-${i}`}>
            <span className="arch-frame">
              <img src={c.img} alt={c.name} loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = c.fallback || "/img2.jpeg"; }} />
              <span className="arch-scrim" />
              <span className="coll-badge">{c.tag}</span>
            </span>
            <span className="arch-cap">
              <small>0{i + 1}</small>
              <b>{c.name}</b>
              <em>Explore →</em>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
};

/* ---------------- FEATURED with no catalogue: real edits, never fake products ---------------- */
const COLLECTION_CARDS = [
  { name: "The Threads of Aura", tag: "Collection", note: "Everyday luxe, woven by hand", img: "/house-threads.jpg", pos: "50% 20%", to: "/collections/threads-of-aura" },
  { name: "The Colors of Aura", tag: "Collection", note: "Nine festive moods, endless colour", img: "/house-colors.png", pos: "50% 50%", to: "/collections/colors-of-aura" },
  { name: "Bandhej — The Sheer Edit", tag: "New launch", note: "Hand-tied dots, sheer drapes", img: "/house-bandhej.jpg", pos: "50% 16%", to: "/collections/bandhani" },
  { name: "Accessories", tag: "Accessories", note: "Jhumkas, juttis & side-ups", img: "/house-acc.jpg", pos: "50% 50%", to: "/collections/accessories" },
];

const FeaturedFallback = ({ failed, onRetry }) => (
  <section id="featured" className="section featured-fallback">
    <div className="sec-head">
      <p className="eyebrow">✦ Fresh off the karigar's table</p>
      <h2>Shop the <em>Collections</em></h2>
      <p className="sec-sub">
        {failed
          ? "Our live catalogue didn't answer just now — nothing is lost, the edits below are all open."
          : "New drops are being shot as we speak. Start with an edit below."}
      </p>
    </div>
    <div className="cf-grid">
      {COLLECTION_CARDS.map((c) => (
        <Link key={c.name} to={c.to} className="cf-card">
          <span className="cf-media">
            <img src={c.img} alt={c.name} loading="lazy" style={{ objectPosition: c.pos }} />
          </span>
          <span className="cf-body">
            <small>{c.tag}</small>
            <b>{c.name}</b>
            <em>{c.note}</em>
            <span className="cf-go">Shop this edit →</span>
          </span>
        </Link>
      ))}
    </div>
    <div className="cf-foot">
      <button type="button" className="cf-retry" onClick={onRetry}>↻ Try loading products again</button>
    </div>
  </section>
);

/* ---------------- PAGE ---------------- */
const Home = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [quickView, setQuickView] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    // Fetch BIG limit so ALL products show up across sections (owner complaint).
    api.get("/api/products?limit=60")
      .then((res) => {
        if (!alive) return;
        const list = storefrontList(res.data);
        setProducts(list);
      })
      .catch(() => { if (alive) { setProducts([]); setFailed(true); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [reloadKey]);

  const featured = useMemo(() => {
    // Featured reel: Bandhej is the headline edit → then Colors → then the rest.
    // Slug-normalized so "Colors of Aura", "colors-of-aura", "the_colors_of_aura" all match.
    const slug = (v) => (v || "").toString().toLowerCase().replace(/^the[\s-]+/, "").replace(/[\s_]+/g, "-").trim();
    const by = (s) => products.filter((p) => slug(p.mainCollection) === s);
    const bandhej = by("bandhani");
    if (bandhej.length) return { items: curate(bandhej).slice(0, 8), to: "/collections/bandhani" };
    const colors = by("colors-of-aura");
    if (colors.length) return { items: curate(colors).slice(0, 8), to: "/collections/colors-of-aura" };
    const rest = products.filter((p) => slug(p.mainCollection) !== "threads-of-aura");
    if (rest.length) return { items: curate(rest).slice(0, 8), to: "/collections" };
    return { items: curate(products).slice(0, 8), to: "/collections" };
  }, [products]);

  return (
    <div className="home">
      <Hero />

      {loading ? (
        <section className="section"><GridSkeleton count={4} /></section>
      ) : featured.items.length ? (
        <Featured products={featured.items} link={featured.to} onQuickView={setQuickView} />
      ) : (
        <FeaturedFallback failed={failed} onRetry={() => setReloadKey((k) => k + 1)} />
      )}

      <Story />
      <Insta />
      <ShopByCat />

      {/* Explore the house: all three, equal cards */}
      <ExploreHouse />

      <section className="section promise">
        <div className="promise-band">
          <p className="eyebrow light">✦ the fine print, but fun</p>
          <h2>Good fabric. Fast ship.<br /><em>No drama.</em></h2>
          <div className="promise-row">
            <div className="promise-item">
              <span className="p-num">01</span>
              <h3>Fabric first</h3>
              <p>Every metre touched by us before it touches you — khadi, cottons & blends built for Indian summers and 50+ washes.</p>
            </div>
            <div className="promise-item">
              <span className="p-num">02</span>
              <h3>Ships in 24–48 hrs</h3>
              <p>Dispatched fast, tracked door-to-door across India. No "where is my order??" anxiety at 2am.</p>
            </div>
            <div className="promise-item">
              <span className="p-num">03</span>
              <h3>Exchanges, minus tears</h3>
              <p>Wrong size? Real humans, easy swaps, secure payments. Write to us — we actually reply.</p>
            </div>
          </div>
          <span className="promise-sticker">♥ packed with pyaar</span>
          <Link to="/collections" className="btn-big light">Start Shopping →</Link>
        </div>
      </section>

      {quickView && <QuickView product={quickView} onClose={() => setQuickView(null)} />}
    </div>
  );
};

export default Home;
