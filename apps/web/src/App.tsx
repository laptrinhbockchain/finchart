function App() {
  return (
    <main className="home">
      <div className="home__content">
        <div className="brand" aria-label="FinChart">
          <span className="brand__mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>FinChart</span>
        </div>
        <p className="eyebrow">Your market workspace</p>
        <h1>See the bigger picture.</h1>
        <p className="intro">
          A clear space for your charts, ideas, and the markets you follow.
        </p>
        <div className="status">
          <span className="status__dot" aria-hidden="true" />
          Workspace foundation ready
        </div>
      </div>
      <footer>FinChart <span aria-hidden="true">·</span> Made for a clearer view</footer>
    </main>
  )
}

export default App
