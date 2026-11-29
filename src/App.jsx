import { useLab } from './lab/LabContext.jsx';
import { LabPanel } from './lab/LabPanel.jsx';
import { Navbar } from './components/Navbar.jsx';
import { ProductHeader } from './components/ProductHeader.jsx';
import { WidgetFlags } from './components/WidgetFlags.jsx';
import { ProductActions } from './components/ProductActions.jsx';
import { EditorWorkspace } from './components/editor/EditorWorkspace.jsx';
import { Details } from './components/Details.jsx';
import { SaveBar } from './components/SaveBar.jsx';
import { useProduct } from './data/useProduct.js';
import { DimsProvider } from './data/DimsContext.jsx';
import { IssuesProvider } from './data/IssuesContext.jsx';
import { PageUiProvider } from './data/PageUiContext.jsx';

// Ширина контейнера (см. Lab → Layout)
// legacy: 1350, как в оригинале с панелью Similar products
// fluid: тянется под окно (до 1760), но не уже 1350 — на узком окне страница скроллится по горизонтали
function containerStyle(mode) {
  if (mode === 'legacy') return { '--page-max': '1350px' };
  if (mode === 'fluid') return { '--page-max': '1760px', '--page-min': '1350px' };
  return { '--page-max': '1440px' };
}

export default function App() {
  const { lab } = useLab();
  const product = useProduct();
  const style = {
    ...containerStyle(lab.containerMode),
    '--accent': lab.accent,
  };

  return (
    <div className={`app ${lab.savePlacement !== 'card' ? 'has-savebar' : ''}`} style={style}>
      <Navbar />
      {/* ошибки страницы: публикует редактор, показывают плавающая панель Save и блок Actions */}
      <PageUiProvider>
      <IssuesProvider key={product.id}>
      <div className="page-width page">
        {/* key: при смене мок-товара всё состояние страницы сбрасывается */}
        <DimsProvider key={product.id} product={product}>
        <main className="page-main">
          <ProductHeader />

          <div className="row-flags">
            <WidgetFlags />
            <ProductActions />
          </div>
          <EditorWorkspace />
          <Details />
        </main>
        </DimsProvider>
      </div>
      <SaveBar key={product.id} />
      </IssuesProvider>
      </PageUiProvider>
      <LabPanel />
    </div>
  );
}
