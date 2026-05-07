export interface M3UChannel {
  id: number;
  name: string;
  group: string;
  raw: string;
  url: string;
}

export interface M3UGroup {
  group: string;
  channels: M3UChannel[];
}

export function parseM3U(text: string): { header: string; groups: M3UGroup[] } {
  const lines = text.split("\n");
  let header = "#EXTM3U\n\n";
  const channels: M3UChannel[] = [];
  let channelId = 0;

  let currentInfo = "";
  let isHeader = true;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith("#EXTM3U")) {
      header = line + "\n\n";
      isHeader = false;
      continue;
    }

    if (line.startsWith("#EXTINF")) {
      currentInfo = line;
      continue;
    }

    if (currentInfo && line && !line.startsWith("#")) {
      const gMatch = currentInfo.match(/group-title="([^"]*)"/i);
      const group = gMatch ? gMatch[1] : "Uncategorized";
      const parts = currentInfo.split(",");
      const name = parts.length > 1 ? parts.slice(1).join(",").trim() : "Unknown Channel";

      channels.push({
        id: channelId++,
        name,
        group,
        url: line,
        raw: currentInfo + "\n" + line + "\n\n",
      });
      currentInfo = "";
    }
  }

  const groupMap: Record<string, M3UChannel[]> = {};
  channels.forEach((ch) => {
    if (!groupMap[ch.group]) groupMap[ch.group] = [];
    groupMap[ch.group].push(ch);
  });

  const groups: M3UGroup[] = Object.entries(groupMap).map(([group, channels]) => ({
    group,
    channels,
  }));

  return { header, groups };
}

export function filterM3U(
  text: string,
  blacklist: string[],
  blacklistGroup: string[]
): string {
  if (blacklist.length === 0 && blacklistGroup.length === 0) return text;

  const { header, groups } = parseM3U(text);
  let result = header;

  groups.forEach((g) => {
    const groupBlocked = blacklistGroup.some(
      (bg) => g.group.toLowerCase().includes(bg.toLowerCase().trim())
    );
    if (groupBlocked) return;

    g.channels.forEach((ch) => {
      const channelBlocked = blacklist.some(
        (bl) => ch.name.toLowerCase().includes(bl.toLowerCase().trim())
      );
      if (!channelBlocked) {
        result += ch.raw;
      }
    });
  });

  return result.trim();
}
