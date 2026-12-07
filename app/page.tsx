import Link from 'next/link';

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="KambaGo, página inicial">
          <span className="brand-mark">K</span>
          <span>KambaGo</span>
        </Link>
        <nav className="header-actions" aria-label="Navegação principal">
          <Link className="button button-quiet" href="/login">Entrar</Link>
          <Link className="button button-primary" href="/register">Criar conta</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">LUANDA, ANGOLA · TÁXI PARTILHADO</p>
          <h1>Vamos juntos.<br />Mais pessoas, menos custos.</h1>
          <p className="hero-description">
            Encontra viagens no teu corredor, combina o teu lugar e acompanha cada
            passo com preços claros em Kwanzas.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary button-large" href="/register">
              Começar agora
            </Link>
            <Link className="text-link" href="/login">Já tenho conta <span aria-hidden="true">→</span></Link>
          </div>
          <div className="hero-note">
            <span className="status-dot" />
            A começar no corredor Zango → Mutamba
          </div>
        </div>
        <div className="hero-image" role="img" aria-label="Táxi a circular em Luanda">
          <div className="route-card">
            <span className="route-label">CORREDOR POPULAR</span>
            <strong>Zango <span aria-hidden="true">→</span> Mutamba</strong>
            <span>Partilha a viagem. Divide o custo.</span>
          </div>
        </div>
      </section>

      <section className="benefits" aria-label="Vantagens do KambaGo">
        <article className="benefit-card">
          <span className="benefit-number">01</span>
          <h2>Preço à vista</h2>
          <p>Consulta o valor por lugar antes de confirmar o teu pedido.</p>
        </article>
        <article className="benefit-card">
          <span className="benefit-number">02</span>
          <h2>Viagens partilhadas</h2>
          <p>Encontra passageiros e motoristas no teu corredor habitual.</p>
        </article>
        <article className="benefit-card">
          <span className="benefit-number">03</span>
          <h2>Conta verificada</h2>
          <p>O teu e-mail e os dados da tua conta ajudam a viajar com confiança.</p>
        </article>
      </section>

      <footer className="site-footer">
        <span>KambaGo · Vamos juntos.</span>
        <Link href="/privacy">Privacidade e termos</Link>
      </footer>
    </main>
  );
}
