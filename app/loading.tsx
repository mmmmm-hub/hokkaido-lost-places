/** 読み込み中のひな形。実際の画面と同じ配置にして、表示が切り替わるときにずれないようにする */
export function ExplorerSkeleton() {
  return (
    <div className="container page" role="status" aria-label="読み込んでいます">
      <div className="stack-2">
        <div className="skeleton" style={{ height: 28, width: "60%" }} />
        <div className="skeleton" style={{ height: 16, width: "40%" }} />
        <div className="skeleton" style={{ height: 320 }} />
        <div className="skeleton" style={{ height: 56 }} />
        <div className="skeleton" style={{ height: 56 }} />
      </div>
    </div>
  );
}

export default function Loading() {
  return <ExplorerSkeleton />;
}
