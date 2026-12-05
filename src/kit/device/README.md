# kit/device

Object-centred scenes: a phone, its lock screen, a wallet card. Pure functions of `frame`; sizes are design px x `unit(theme)`; colours come from theme tokens only. Geometry lives in `geometry.ts` (unit-tested in `tests/kit/device.test.ts`).

```tsx
<DeviceFrame frame={frame} start={0.1} height={844}>
  <LockScreen frame={frame} start={0.9} width={w} height={h} time="9:41" date="Sunday, November 29" notifications={[{app: 'Budget', title: 'Rent is due Friday'}]} />
</DeviceFrame>
<WalletCard frame={frame} start={0.1} sweepAt={0.9} number="4242424242424242" holder="ALEX MORGAN" />
<AppScreen frame={frame} width={w} height={h} title="Activity summary"
  fields={[{label: 'First entry', value: '42', at: 0.4}]}
  result={{label: 'Total', value: 42, format: 'int', at: 1.4}} />
```

| Export | Purpose |
| --- | --- |
| `<DeviceFrame>` | iPhone bezel, Dynamic Island, rounded screen mask; children render inside the screen. `height` in design px. |
| `<LockScreen>` | Date, large time and a notification stack that springs in (`start`, `stagger`, `end`). Takes the screen size in px (`deviceGeometry(h).screen`). |
| `<NotificationBanner>` | Glass banner (app, title, body, when) with a spring slide; `index` x `stagger` delays it. |
| `<WalletCard>` | ISO-proportion glass card: tint gradient, chip, masked number, holder/expiry, one-shot specular sweep (`sweepAt`). |
| `deviceGeometry`, `fitDevice`, `lockScreenLayout`, `notificationMotion`, `cardGeometry`, `specularSweep`, `formatCardNumber`, `deviceSceneLayout` | Pure geometry and motion helpers. |
| `<AppScreen>` | Generic screen title, fields that type in, a rolling result, and an optional screen-recording replacement. Its `width` and `height` are screen pixels. |
| `typedText`, `cursorOn`, `fieldCursorOn` | Pure seconds-based typing and cursor timing; long fields finish within 1.5 seconds. |
| `appScreenLayout` | Fits title, field rows and result card inside the screen box. |
| `appScreenContent` | Selects the mock screen or capture mode; `capture.startFrom` is seconds. |
| `appScreenValidationIssues` | Pure validation for device scenes that use `object: 'appScreen'`. |

Scene type `device` supports `object: 'lockScreen' | 'walletCard' | 'appScreen'`. For `appScreen`, pass `fields: [{label, value, at}]` and `result: {label, value, format, at}`; times are seconds from scene start. Its `title` becomes the screen title. `capture: {src, startFrom?}` replaces the mock screen with a recording from `public/` (or an absolute URL) at the same size. The Device demo includes a generic app-screen example in both orientations: `Kit-Device-Demo`, `Kit-Device-Demo-Vertical` (`src/kit/device/entry.tsx`).
