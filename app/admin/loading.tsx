/** Shown in the admin's content area while a page loads; the header and side menu stay where they are. */
export default function Loading() {
  return (
    <div className="pageskel adminskel" aria-busy="true" aria-label="Loading">
      <div className="adminskelhead">
        <span className="skel title" style={{ width: "min(260px, 60vw)", height: 38 }} />
        <span className="skel text" style={{ width: "min(200px, 45vw)" }} />
      </div>
      <div className="panel adminskelpanel">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="adminskelrow">
            <span className="skel text" style={{ width: "18%" }} />
            <span className="skel text" style={{ width: "32%" }} />
            <span className="skel text" style={{ width: "14%" }} />
            <span className="skel text" style={{ width: "10%", marginLeft: "auto" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
