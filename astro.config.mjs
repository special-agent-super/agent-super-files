// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';

export default defineConfig({
  site: 'https://agentsuperfiles.com',
  // Keep accepting YouTube's standard embed code in MDX, including no-cookie links.
  integrations: [mdx({
    processor: satteri({
      mdastPlugins: [{
        name: 'youtube-previews',
        mdxJsxFlowElement(node, ctx) {
          if (node.name !== 'iframe') return;
          const src = node.attributes.find(a => 'name' in a && a.name === 'src')?.value;
          if (typeof src === 'string' && /^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/[\w-]{11}(?:[?#]|$)/.test(src)) {
            ctx.setProperty(node, 'name', 'YouTube');
          }
        },
      }],
    }),
  })],
});
