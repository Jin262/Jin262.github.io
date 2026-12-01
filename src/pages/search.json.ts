import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { postUrl } from '../lib/series';

// 헤더 검색창이 처음 열릴 때 한 번 받아 가는 검색 목록. 글과 스크랩의 제목·설명·분류를 담는다.
export const GET: APIRoute = async () => {
	const [posts, links, series] = await Promise.all([getCollection('blog'), getCollection('links'), getCollection('series')]);
	const seriesTitle = new Map(series.map((s) => [s.id, s.data.title]));
	const items = [
		...posts
			.toSorted((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
			.map((p) => ({
				type: 'post',
				title: p.data.title,
				text: p.data.description,
				tags: [p.data.category, p.data.series ? seriesTitle.get(p.data.series.id) : undefined].filter(Boolean),
				url: postUrl(p),
				date: p.data.pubDate.toISOString().slice(0, 10),
			})),
		...links
			.toSorted((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
			.map((l) => ({
				type: 'link',
				title: l.data.title,
				text: l.data.summary,
				tags: [l.data.source, ...l.data.tags].filter(Boolean),
				url: l.data.url,
				date: l.data.date.toISOString().slice(0, 10),
			})),
	];
	return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
