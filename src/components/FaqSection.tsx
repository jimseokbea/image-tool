import type { FaqEntry } from '../types/site.ts'

export function FaqSection({ faq }: { faq: readonly FaqEntry[] }) {
  return (
    <section className="faq-section" aria-labelledby="faq-title">
      <h2 id="faq-title">자주 묻는 질문</h2>
      {faq.map(({ question, answer }) => (
        <details key={question}><summary>{question}</summary><p>{answer}</p></details>
      ))}
    </section>
  )
}
