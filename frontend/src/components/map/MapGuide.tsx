import { Plus } from 'lucide-react';
import { Token } from './FloorPlan.tsx';
import styles from './MapGuide.module.css';

/** Legenda ilustrada (aberta pelo botão "Como ler" do mapa): explica os ímãs e os elementos da planta. */
export default function MapGuide() {
  return (
        <div className={styles.body}>
          <div className={styles.samples} aria-hidden>
            <div className={styles.sample}>
              <div className={styles.cell}>
                <Token color="#1a7f5a" fill={70} code="FOL-001" shape="square" size={64} />
                <span className={styles.flag} />
              </div>
              <small>IBC</small>
            </div>
            <div className={styles.sample}>
              <div className={styles.cell}>
                <Token color="#2563a8" fill={35} code="NPK-010" size={64} />
              </div>
              <small>Barril / bombona</small>
            </div>
            <div className={styles.sample}>
              <div className={`${styles.cell} ${styles.empty}`}>
                <Plus size={20} />
              </div>
              <small>Posição livre</small>
            </div>
          </div>

          <ul className={styles.points}>
            <li>
              <b>Cor do ímã</b> = qual é o produto. Veja a legenda de cores acima da planta.
            </li>
            <li>
              <b>Etiqueta</b> = código do produto (ex.: <code>FOL-001</code>).
            </li>
            <li>
              <b>Anel escuro em volta</b> = nível: quanto maior o arco, mais cheio está o recipiente.
            </li>
            <li>
              <b>Formato</b>: quadrado = IBC; redondo = barril ou bombona.
            </li>
            <li>
              <b>Ponto no canto</b>: laranja vence em até 60 dias; vermelho já venceu.
            </li>
            <li>
              <b>Quadrado vazio</b> = posição livre: clique para armazenar. Clique num ímã para ver detalhes e registrar saída ou transferência.
            </li>
            <li>
              <b>Etiquetas, corredor amarelo e ícones</b> (caixas, extintor, MAX 3) reproduzem o quadro da fábrica. Ajuste tudo em{' '}
              <b>Editar planta</b>.
            </li>
            <li>
              Use <b>+ e −</b> para ampliar e arraste o quadro para mover a vista. A letra no canto de cada bloco é o código do setor.
            </li>
          </ul>
        </div>
  );
}
