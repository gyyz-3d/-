import { Card as SceneCard } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Slider } from "@astryxdesign/core/Slider";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Button } from "@astryxdesign/core/Button";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import React, { useState } from "react";

type GuideLink = { title: string; href: string; place?: string };
type Card = { title: string; subtitle: string; image: string };
type Panel =
  | { mode: "menu"; actions: [string, string, string][]; fullscreen: boolean }
  | {
    mode: "tour";
    english: boolean;
    label: string;
    ambiguous: boolean;
    links: GuideLink[];
  }
  | {
    mode: "light";
    hour: number;
    weather: number;
    quality: number;
    setHour: (n: number) => void;
    choose: (name: string) => void;
  }
  | { mode: "help" }
  | { mode: "about"; credits: string }
  | { mode: "cars" | "rooms" | "wings"; cards: Card[] };

function Continue({ label = "继续漫游" }: { label?: string }) {
  return (
    <section className="wide">
      <Button label={label} variant="primary" size="lg" data-do="close" />
    </section>
  );
}
function Guide(
  { english: en, label, links, ambiguous }: Extract<Panel, { mode: "tour" }>,
) {
  const [offline, setOffline] = useState(false);
  return (
    <section lang={en ? "en" : "zh-Hans"}>
      <nav className="tour-links" aria-label={label}>
        {ambiguous && (
          <p>
            {en ? "Choose a tour stop" : "此处暂无明确匹配，请选择导览地点"}
          </p>
        )}
        {links.map(({ title, href, place }) => (
          <Button
            label={title}
            size="lg"
            endContent={place
              ? <Text color="accent" type="supporting">{place}</Text>
              : undefined}
            key={title}
            href={href}
            onClick={(e) => {
              if (!navigator.onLine) {
                e.preventDefault();
                setOffline(true);
              }
            }}
          />
        ))}
        <Text type="supporting" color="secondary">
          {en
            ? "Leaving the game discards your progress. Continue exploring to keep your current position."
            : "离开游戏后，漫游进度不会保存。选择「继续漫游」可留在当前位置。"}
        </Text>
        {offline && (
          <p role="status">
            {en
              ? "Offline. Reconnect or continue exploring."
              : "网络已断开，可继续漫游或联网后重试。"}
          </p>
        )}
      </nav>
      <Continue label={en ? "Continue exploring" : "继续漫游"} />
    </section>
  );
}
function Choices(
  { name, label, items, initial, choose }: {
    name: string;
    label: string;
    items: string[];
    initial: number;
    choose: (value: string) => void;
  },
) {
  const [value, setValue] = useState(String(initial));
  return (
    <Stack gap={2}>
      <Text>{label}</Text>
      <SegmentedControl
        label={label}
        layout="fill"
        size="lg"
        value={value}
        onChange={(v) => {
          setValue(v);
          choose(name + v);
        }}
      >
        {items.map((item, i) => (
          <SegmentedControlItem key={item} label={item} value={String(i)} />
        ))}
      </SegmentedControl>
    </Stack>
  );
}
function Light(p: Extract<Panel, { mode: "light" }>) {
  const [minutes, setMinutes] = useState(p.hour);
  return (
    <Stack gap={4}>
      <Slider
        label="时间"
        min={0}
        max={1439}
        step={1}
        value={minutes}
        valueDisplay="text"
        formatValue={(v) =>
          [Math.floor(v / 60), v % 60].map((n) => String(n).padStart(2, "0"))
            .join(":")}
        onChange={(n: number) => {
          setMinutes(n);
          p.setHour(n);
        }}
      />
      <Choices
        name="weather"
        label="天气"
        items={["晴朗", "雨后", "下雨", "多云"]}
        initial={p.weather}
        choose={p.choose}
      />
      <Choices
        name="quality"
        label="画质"
        items={["流畅", "均衡", "精细"]}
        initial={p.quality}
        choose={p.choose}
      />
      <Text type="supporting" color="secondary">
        流畅模式会缩短小物件的显示距离，关闭实时阴影与平面倒影。均衡和精细模式适合取景。
      </Text>
      <Button label="回到场景" variant="primary" size="lg" data-do="close" />
    </Stack>
  );
}
const keyTable: [string, ...[string, string][]][] = [
  [
    "漫步与视角",
    ["W A S D", "前后左右移动"],
    ["拖动鼠标", "环顾四周"],
    ["滚轮", "拉近或拉远"],
    ["Q E / ↑ ↓", "左右转向或俯仰"],
    ["Shift", "跑步或加速"],
    ["空格", "跳跃、上浮或爬升"],
    ["C", "下潜、下降或开关车门"],
    ["V", "切换视角"],
  ],
  [
    "互动与出行",
    ["F", "靠近载具上车、拦停或下车"],
    ["G", "进入建筑、坐下或附近互动"],
    ["Y", "跟同学打招呼"],
    ["X", "喷气背包起飞或降落"],
    ["J / U", "切换人物或校服"],
    ["Z", "打开车库"],
    ["R", "回中心广场"],
  ],
  [
    "地图与画面",
    ["M / N", "打开地图或查看全域"],
    ["I / L", "室内场景或教学楼首层"],
    ["T", "切换时段"],
    ["B", "切换声音"],
    ["P / H", "拍照或隐藏界面"],
    ["Esc / ?", "菜单或操作指南"],
  ],
];
function Content(p: Panel) {
  switch (p.mode) {
    case "menu":
      return (
        <>
          <Grid columns={2} gap={2}>
            {p.actions.map(([id, sym, label]) => (
              <Button
                size="lg"
                key={id}
                data-do={id}
                label={label}
                icon={
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    aria-hidden
                  >
                    <path d={sym} />
                  </svg>
                }
              />
            ))}
          </Grid>
          <Continue />
          <footer className="subline">
            <Button
              size="sm"
              variant="ghost"
              data-do="screen"
              label={p.fullscreen ? "退出全屏" : "全屏"}
            />
            <Button
              size="sm"
              variant="ghost"
              data-do="about"
              label="场景与来源"
            />
            <Button
              size="sm"
              variant="ghost"
              data-do="reset"
              label="回中心广场"
            />
          </footer>
        </>
      );
    case "light":
      return <Light {...p} />;
    case "tour":
      return <Guide {...p} />;
    case "help":
      return (
        <>
          {keyTable.map(([title, ...entries]) => (
            <section key={title}>
              <Heading level={3}>{title}</Heading>
              {entries.map(([key, action]) => (
                <section key={key} className="key">
                  <kbd>{key}</kbd>
                  {action}
                </section>
              ))}
            </section>
          ))}
          <p>
            在湖里按住 C
            下潜，按住空格上浮。骑车时空格刹车。自行车停在南明门两侧的雨棚，飞行器停在民族大联欢广场。触屏可用摇杆移动，拖动画面转向。
          </p>
          <Continue />
        </>
      );
    case "about":
      return (
        <Stack gap={3}>
          <Heading level={3}>漫游贵阳一中 · 网页版</Heading>
          <Text>场景为艺术化重建。地图与游戏仅供漫游体验。</Text>
          <pre id="license">{p.credits}</pre>
        </Stack>
      );
    default:
      return (
        <>
          <section className="cards">
            {p.cards.map(({ title, subtitle, image }, i) => (
              <SceneCard key={i} padding={0} elevation="low">
                <button type="button" data-do={"slot" + i}>
                  {/* Blob URLs come from the offline resource table. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="" src={image} />
                  <Stack gap={1} padding={2}>
                    <Text weight="semibold">{title}</Text>
                    <Text type="supporting" color="secondary">{subtitle}</Text>
                  </Stack>
                </button>
              </SceneCard>
            ))}
          </section>
          {p.mode === "cars" && (
            <p>点击车辆即可上车。靠近路边的车按 F 也可以乘坐。</p>
          )}
        </>
      );
  }
}
let root: Root | undefined;
function show(panel: Panel | null) {
  const host = document.getElementById("body")!;
  root ??= createRoot(host);
  flushSync(() =>
    root!.render(panel ? <Content key={panel.mode} {...panel} /> : null)
  );
  host.scrollTop = 0;
  if (panel?.mode === "tour") {
    host.querySelector("a")?.focus({ preventScroll: true });
  }
}

Object.assign(window, { GamePanels: { show } });
