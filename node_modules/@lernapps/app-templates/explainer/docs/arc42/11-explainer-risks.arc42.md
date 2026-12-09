# Risks and Technical Debt

The explainer's risks, besides the generic ones.

## YouTube's Player After the Click

Once the player of youtube-nocookie.com loads, YouTube gets the learner's IP address and may keep data in its own
frame; the privacy-enhanced host only defers that until the click. The app cannot limit what the player does.

```arc42
:::risk
id: risk-explainer-video-after-click
severity: low
title: After the click, YouTube's player sends data to Google
mitigation: Nothing loads before the click; the note says what the click sends; the standing choice is the learner's and can be withdrawn; the catalog entry declares thirdParty on-click.
:::
```

## A 3D Model on a School Tablet

The budget of a 3D model (3 MB, 150 000 triangles, textures of 2048 pixels) is reasoned, not measured on the devices
schools have. A model within it may still turn slowly on an old tablet, or take long on a crowded school network.

```arc42
:::risk
id: risk-explainer-3d-on-tablets
severity: low
title: A 3D model within its budget may still be slow on an old school tablet
mitigation: Nothing loads before the click, and the button says the size; the image with its markers and legend stays the page's content; the build fails above the budget and warns from 1.5 MB; the model is drawn only when it changes. Measure on real devices and lower the budget if needed.
:::
```
