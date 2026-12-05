// The initial HTML also serves these answers to readers without JavaScript.
type Question = { name: string; acceptedAnswer: { text: string } }
const questions: Question[] = JSON.parse(document.getElementById('faq-data')!.textContent!).mainEntity

export function FaqSection() {
  return (
    <section className="faq-section" aria-labelledby="faq-title">
      <h2 id="faq-title">자주 묻는 질문</h2>
      {questions.map(({ name, acceptedAnswer }) => (
        <details key={name}><summary>{name}</summary><p>{acceptedAnswer.text}</p></details>
      ))}
    </section>
  )
}
