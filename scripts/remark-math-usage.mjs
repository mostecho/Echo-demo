/** Record math after remark-math has parsed it, so plain pages can omit its stylesheet. */
export default function remarkMathUsage() {
  const hasMath = (node) => node.type === 'math' || node.type === 'inlineMath' || node.children?.some(hasMath);
  return (tree, file) => {
    if (hasMath(tree) && file.data.astro?.frontmatter) file.data.astro.frontmatter.themeHasMath = true;
  };
}
