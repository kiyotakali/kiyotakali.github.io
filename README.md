# Ken Li — Personal Homepage

Source for [kiyotakali.github.io](https://kiyotakali.github.io/).

## Local preview

```bash
python3 -m http.server 4000
```

Then open <http://127.0.0.1:4000/>.

## Editing the homepage

GitHub Pages serves the root of `master`. The page is static and works without a build server.

- Update personal information and links in `index.html`, and layout in `style.css`.
- The avatar and illustrations are in `assets/art/`. Project clips and publication figures are in `assets/work/` and `assets/pub/`.
- The animation and navigation source is in `src/`. After editing it or `style.css`, run `npm ci` and `npm run build` with Node.js 20 or newer. The build refreshes the asset versions in `index.html`. Commit that file and any changes to `assets/journey.js` with the source.
- Run `npm run bundle` for an optional single-file preview.
- The `ARIO/` demo has its own entry point. Existing URLs in `images/` and the earlier theme assets remain available.

## Credits

The current layout takes inspiration from [Jiazhe Wei’s homepage](https://jiazhewei.github.io/). Font and Three.js licenses are included in `assets/fonts/` and `assets/three-LICENSE.txt`.

### Earlier theme attribution

The earlier homepage directly reused the compiled layout and styling of the MIT-licensed [JiazheWei.github.io](https://github.com/JiazheWei/JiazheWei.github.io) template, which is based on [AcadHomepage](https://github.com/RayeRen/acad-homepage.github.io). Personal content and assets are maintained in this repository. See [LICENSE](LICENSE).
