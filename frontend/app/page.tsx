import { IconButton } from "@astryxdesign/core/IconButton";
import { Button } from "@astryxdesign/core/Button";
import {
  ArrowLeft,
  Camera,
  Crosshair,
  List,
  Minus,
  Plus,
  X,
} from "@phosphor-icons/react/dist/ssr";
export default function Game() {
  return (
    <article id="game-shell">
      <canvas id="game" tabIndex={0} aria-label="漫游贵阳一中三维场景"></canvas>
      <Hud />
      <Sheet />
      <Loading />
    </article>
  );
}
function Hud() {
  return (
    <section id="hud" hidden>
      <button
        type="button"
        id="where"
        className="plate"
        data-do="tour"
        disabled
      >
        <small id="region"></small>
        <strong id="place"></strong>
        <span id="guideLabel" hidden></span>
      </button>
      <aside className="cluster">
        <button
          type="button"
          className="plate"
          id="day"
          data-do="light"
          aria-label="时间与天气"
        >
          <time id="watch"></time>
          <b id="period"></b>
          <span id="weather"></span>
        </button>
        <IconButton
          size="lg"
          elevation="low"
          data-do="photo"
          label="拍照 P"
          icon={<Camera />}
        />
        <IconButton
          size="lg"
          elevation="low"
          data-do="menu"
          label="菜单 Esc"
          icon={<List />}
        />
      </aside>
      <button
        type="button"
        id="compass"
        className="plate"
        data-do="map"
        aria-label="地图 M"
        title="打开地图　M"
      >
        <canvas id="mini"></canvas>
        <small>N</small>
      </button>
      <section id="dial" className="plate" hidden></section>
      <section id="toast" className="plate" aria-live="polite" hidden></section>
      <section id="chat" className="plate" hidden></section>
      <button type="button" className="plate" id="action" hidden></button>
      <section id="intro" className="plate">
        <kbd>W A S D</kbd> 移动 <em></em> 拖动环顾 <em></em>
        <kbd>M</kbd> 地图 <em></em>
        <kbd>?</kbd> 操作
      </section>
      <section id="touch" hidden>
        <section id="joystick">
          <i></i>
        </section>
        <section id="mobileKeys">
          <Button data-hold="ShiftLeft" label="快" />
          <Button data-hold="KeyC" id="touchDown" label="降">
            <span id="touchDownLabel">降</span>
          </Button>
          <Button data-do="view" label="视角" />
          <Button data-hold="Space" id="touchUp" label="跳">
            <span id="touchUpLabel">跳</span>
          </Button>
        </section>
      </section>
    </section>
  );
}
function Sheet() {
  return (
    <section id="shade" hidden>
      <section
        id="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="caption"
      >
        <header>
          <IconButton
            id="back"
            hidden
            data-do="back"
            label="上一级"
            icon={<ArrowLeft />}
          />
          <h2 id="caption"></h2>
          <span id="aside"></span>
          <Button id="mapTour" data-do="tour" hidden label="校园导览">
            <span id="mapTourLabel">校园导览</span>
          </Button>
          <IconButton
            variant="ghost"
            data-do="close"
            label="关闭"
            icon={<X />}
          />
        </header>
        <section id="body"></section>
        <section id="world" hidden>
          <canvas id="chart" aria-label="校园与观山湖地图"></canvas>
          <section id="tabs">
            <Button data-do="campus" label="校园" />
            <Button data-do="district" label="全域" />
            <IconButton
              variant="ghost"
              data-do="locate"
              label="定位"
              icon={<Crosshair />}
            />
          </section>
          <section id="zoom">
            <IconButton
              variant="ghost"
              data-do="zoomIn"
              label="放大"
              icon={<Plus />}
            />
            <IconButton
              variant="ghost"
              data-do="zoomOut"
              label="缩小"
              icon={<Minus />}
            />
          </section>
          <section id="barScale"></section>
          <span id="source">© OpenStreetMap contributors</span>
          <section id="pin" hidden></section>
        </section>
      </section>
    </section>
  );
}
function Loading() {
  return (
    <section id="loading">
      <section className="hills"></section>
      <main>
        <small>贵阳　 /　 观山湖区</small>
        <h1>漫游贵阳一中</h1>
        <p id="departure">从南明门出发</p>
      </main>
      <footer>
        <section>
          <span id="step">正在打开离线游戏</span>
          <span id="progress"></span>
        </section>
        <section id="track">
          <i id="bar"></i>
        </section>
        <a id="guideFallback" hidden></a>
        <Button id="reload" hidden label="重新加载" variant="primary" />
      </footer>
      <noscript>请在支持 JavaScript 的浏览器里打开本文件。</noscript>
    </section>
  );
}
