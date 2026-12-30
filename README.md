# Abstract Inc. — Central 3D de Agentes

Painel interativo 3D construído a partir da especificação `abstract-inc-projeto.md`, com um **banco de texturas procedurais em Canvas 2D altamente otimizado** (zero assets externos).

## Arquivos

- [`central_de_agentes.html`](./central_de_agentes.html) — Aplicação única autocontida pronta para abrir direto no navegador ou hospedar no site painel.
- [`textures/abstract-texture-bank.js`](./textures/abstract-texture-bank.js) — Módulo standalone reutilizável com o mesmo banco de texturas embutido no HTML (`window.createAbstractTextureBank`).

## Otimizações Aplicadas nas Texturas

1. **Zero dependências externas (Canvas 2D procedural):** todas as texturas são geradas deterministicamente (PRNG com seed fixa) no boot — zero requisições HTTP extras, carregamento instantâneo e funcionamento offline via `file://`.
2. **Dimensões Power-of-Two (PoT) escaláveis (`HD` / `OPT`):** tamanhos de `64` a `512` (`1024×256` apenas no letreiro principal da fachada), com redução automática de 50% em telas menores / dispositivos com pouca memória (ou via botão **HD / OPT** no topo).
3. **Cache e compartilhamento real de materiais:** cada textura de superfície única aplica `repeat` diretamente no registro sem clonar `CanvasTexture` à toa; `facadeCladding` e `clothWeaveBump` são reutilizados entre múltiplos materiais.
4. **Mapas de relevo (`bumpMap`) leves:** gerados em resolução reduzida (`128×128`) e espaço linear (`sRGB = false`), entregando profundidade tátil em madeiras, espumas acústicas, ripados e tecidos com mínimo custo de VRAM.
5. **Texturas animadas com throttle (8–10 Hz) e sem mipmaps:** `mixerLeds`, `serverLeds` e `signOnAir` usam `generateMipmaps = false` + `LinearFilter` e atualizam em intervalos fixos (`100ms`, `125ms`, `140ms`) em vez de 60 Hz.
6. **Anisotropia limitada (`max 4x` em HD, `2x` em OPT):** nitidez em ângulos oblíquos sem derrubar FPS em GPUs integradas ou mobile.
7. **Sombras de contato AO nos personagens:** blob radial `64×64` compartilhado para aterrar os personagens no piso com baixo custo.
8. **Limpeza explícita (`dispose`):** descarte de texturas, materiais e geometrias ao alternar qualidade (`HD / OPT`) ou reconstruir o cenário.

## Como usar `abstract-texture-bank.js` em outro painel

```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="./textures/abstract-texture-bank.js"></script>
<script>
  const texBank = createAbstractTextureBank(THREE, renderer, { quality: 'auto', maxAnisotropy: 4 });
  // No loop requestAnimationFrame:
  texBank.update(now);
  // Ao alternar Dia/Noite:
  texBank.setNightMode(isNight);
  // Inspeção de uso estimado de VRAM:
  console.log(texBank.getStats());
</script>
```
