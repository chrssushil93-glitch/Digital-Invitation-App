/** Shown in the content area while a studio page loads; the header and tab bar stay where they are. */
export default function Loading() {
  return (
    <div className="pageskel" aria-busy="true" aria-label="Loading">
      <div className="pagehead">
        <div>
          <span className="skel text" style={{ width: 140 }} />
          <span className="skel title" style={{ width: "min(420px, 80vw)", height: 44 }} />
          <span className="skel text" style={{ width: "min(300px, 60vw)" }} />
        </div>
      </div>
      <div className="skelgrid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeltile">
            <span className="skelart"><span className="skel card" /></span>
            <span className="skel text" style={{ width: "40%" }} />
            <span className="skel title" style={{ width: "75%" }} />
            <span className="skel text" style={{ width: "55%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
