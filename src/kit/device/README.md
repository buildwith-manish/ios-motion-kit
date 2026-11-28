# kit/device

Object-centred scenes: a phone, its lock screen, a wallet card. Pure functions of `frame`; sizes are design px x `unit(theme)`; colours come from theme tokens only. Geometry lives in `geometry.ts` (unit-tested in `tests/kit/device.test.ts`).

```tsx
<DeviceFrame frame={frame} start={0.1} height={844}>
  <LockScreen frame={frame} start={0.9} width={w} height={h} time="9:41" date="Sunday, November 29" notifications={[{app: 'Budget', title: 'Rent is due Friday'}]} />
</DeviceFrame>
<WalletCard frame={frame} start={0.1} sweepAt={0.9} number="4242424242424242" holder="ALEX MORGAN" />
```

| Export | Purpose |
| --- | --- |
| `<DeviceFrame>` | iPhone bezel, Dynamic Island, rounded screen mask; children render inside the screen. `height` in design px. |
| `<LockScreen>` | Date, large time and a notification stack that springs in (`start`, `stagger`, `end`). Takes the screen size in px (`deviceGeometry(h).screen`). |
| `<NotificationBanner>` | Glass banner (app, title, body, when) with a spring slide; `index` x `stagger` delays it. |
| `<WalletCard>` | ISO-proportion glass card: tint gradient, chip, masked number, holder/expiry, one-shot specular sweep (`sweepAt`). |
| `deviceGeometry`, `fitDevice`, `lockScreenLayout`, `notificationMotion`, `cardGeometry`, `specularSweep`, `formatCardNumber`, `deviceSceneLayout` | Pure geometry and motion helpers. |

Scene type `device` (`object: 'lockScreen' | 'walletCard'`, `title`, `body`, `time`, `date`, `notifications`, `card`) lays the object beside the headline in landscape and above it in vertical. Demo: `Kit-Device-Demo`, `Kit-Device-Demo-Vertical` (`src/kit/device/entry.tsx`).
