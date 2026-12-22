const TRYING = 'experimentar'

/** Whether to ask for the app to be installed first: an ordinary iPhone tab can lose its data (ADR-0002). */
export function needsInstall() {
  const phone = /iPhone|iPad|Android/.test(navigator.userAgent)
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true)
  return phone && !installed && sessionStorage.getItem(TRYING) === null
}

export function Install() {
  const android = /Android/.test(navigator.userAgent)
  const steps = android
    ? [
        'Toque nos três pontinhos do Chrome',
        'Escolha “Instalar app” ou “Adicionar à tela inicial”',
        'Abra pelo ícone novo',
      ]
    : ['Toque em Compartilhar', 'Escolha “Adicionar à Tela de Início”', 'Abra pelo ícone novo']
  const tryIt = () => {
    sessionStorage.setItem(TRYING, 'sim')
    window.location.reload()
  }
  return (
    <main className="screen">
      <h1>Coloque o Já Volto na tela de início</h1>
      <p>Assim suas partidas ficam guardadas neste celular.</p>
      <ol className="rows">
        {steps.map((step, index) => (
          <li className="row" key={step}>
            <span className="number">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <p className="soft">Se você só usar o navegador, o celular pode apagar as partidas.</p>
      <div className="bottom">
        <button type="button" className="link" onClick={tryIt}>
          Só experimentar no navegador
        </button>
      </div>
    </main>
  )
}
