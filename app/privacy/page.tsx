import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <main className="page-shell">
      <Link className="text-link" href="/">← Voltar ao início</Link>
      <article className="panel legal-panel">
        <p className="eyebrow">KAMBAGO</p>
        <h1>Privacidade e termos</h1>
        <p>
          Os textos legais e o registo regulatório ainda estão pendentes de
          validação. Antes de usar o serviço, consulta os termos apresentados no
          registo e contacta o suporte se precisares de esclarecimentos.
        </p>
        <p className="notice">
          Este conteúdo é informativo e não substitui aconselhamento jurídico.
        </p>
      </article>
    </main>
  );
}
