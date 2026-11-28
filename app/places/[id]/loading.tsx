export default function Loading() {
  return (
    <div className="container page" role="status" aria-label="読み込んでいます">
      <div className="stack-2">
        <div className="skeleton" style={{ height: 16, width: 200 }} />
        <div className="skeleton" style={{ height: 24, width: 96 }} />
        <div className="skeleton" style={{ height: 32, width: "50%" }} />
        <div className="skeleton" style={{ height: 64 }} />
        <div className="skeleton" style={{ height: 160 }} />
      </div>
    </div>
  );
}
