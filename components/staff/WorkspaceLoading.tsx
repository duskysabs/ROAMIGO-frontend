export default function WorkspaceLoading() {
  return <div className="workspace-loading" role="status" aria-busy="true">
    <span className="sr-only">Loading current workspace data...</span>
    <div aria-hidden="true">
      <div className="workspace-loading-heading"><div className="workspace-skeleton title" /><div className="workspace-skeleton subtitle" /></div>
      <div className="workspace-loading-metrics">{[0, 1, 2, 3].map(index => <div className="workspace-loading-card" key={index}><div className="workspace-skeleton subtitle" /><div className="workspace-skeleton value" /><div className="workspace-skeleton subtitle" /></div>)}</div>
      <div className="workspace-loading-panel"><div className="workspace-skeleton title" />{[0, 1, 2, 3, 4].map(index => <div className="workspace-loading-row" key={index}>{[0, 1, 2, 3].map(cell => <div className="workspace-skeleton" key={cell} />)}</div>)}</div>
    </div>
  </div>;
}
