function loadFile(filePath) {
	var result = null;
	var xmlhttp = new XMLHttpRequest();
	xmlhttp.open("GET", filePath, false);
	xmlhttp.send();
	if (xmlhttp.status==200) {
		result = xmlhttp.responseText;
	}
		return result;
}

function markdownToHtml(text) {
  const saved = [];
  const save = (html) => `\u0000${saved.push(html) - 1}\u0000`;
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safe = (url) => (/^(https?:|mailto:|[^:]*([\/?#]|$))/i.test(url) ? url : '#');

  const inline = (s) =>
    s
      .replace(/`([^`]+)`/g, (_, code) => save(`<code>${code}</code>`))
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => save(`<img src="${safe(url)}" alt="${alt}">`))
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => `${save(`<a href="${safe(url)}">`)}${label}</a>`)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>');

  const source = String(text)
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    // Set fenced code blocks aside first so nothing inside them gets formatted
    .replace(/^```.*\n([\s\S]*?)^```[ \t]*$/gm, (_, code) => `\n${save(`<pre><code>${escape(code)}</code></pre>`)}\n`);

  const html = escape(source)
    .split(/\n\s*\n|\n(?=#{1,6} )|(?<=^#{1,6} .*)\n/m)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const heading = block.match(/^(#{1,6}) (.*)$/);
      if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
      if (/^\u0000\d+\u0000$/.test(block)) return block;
      if (/^([-*_])\1{2,}$/.test(block)) return '<hr>';
      if (/^&gt;/.test(block)) return `<blockquote>${inline(block.replace(/^&gt; ?/gm, ''))}</blockquote>`;

      for (const [tag, marker] of [['ul', /^[-*+] /], ['ol', /^\d+\. /]]) {
        const lines = block.split('\n');
        if (lines.every((line) => marker.test(line))) {
          return `<${tag}>${lines.map((line) => `<li>${inline(line.replace(marker, ''))}</li>`).join('')}</${tag}>`;
        }
      }
      return `<p>${inline(block)}</p>`;
    })
    .join('\n');

  const restore = (s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => restore(saved[i]));
  return restore(html);
}
	
let file = loadFile("./README.md");
let html = markdownToHtml(file);
			
// html = html.replaceAll("\n", "<br>");
document.getElementById("readme-content").innerHTML += "<div class='README' style='background:lightgrey; padding:10px; margin:25px;'>" + html + "</div>";
