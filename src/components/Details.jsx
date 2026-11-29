import { useProduct } from '../data/useProduct.js';

/*
 * Details: структура как в оригинале (Description · LLM service result · Initial data from parser),
 * только аккуратнее типографика: слева описание, справа две группы «ключ: значение».
 *   Description — собрано парсером с PDP.
 *   LLM service result — нейронка, бывает неточно.
 *   Initial data from parser — определено точно (страница или фид клиента).
 */

function KeyValues({ rows }) {
  return (
    <dl className="dt-kv">
      {rows.map(([k, v]) => (
        <div key={k} className="dt-kv-row">
          <dt>{k}</dt>
          <dd>
            {/^https?:\/\//.test(v) ? (
              <a href={v} target="_blank" rel="noreferrer" className="dt-link">{v}</a>
            ) : (
              v
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Details() {
  const { description: DESCRIPTION, llm: LLM_RESULT, parser: PARSER_DATA } = useProduct();
  return (
    <section className="card details" aria-label="Details">
      <h2 className="details-title">Details</h2>

      <div className="details-body">
          <div className="dt-col">
            <h3 className="dt-h">Description</h3>
            <div className="dt-desc">
              {DESCRIPTION.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
          </div>

          <div className="dt-col">
            <h3 className="dt-h">LLM service result</h3>
            <KeyValues rows={LLM_RESULT} />

            <h3 className="dt-h dt-h--gap">Initial data from parser</h3>
            <KeyValues rows={PARSER_DATA} />
          </div>
      </div>
    </section>
  );
}
