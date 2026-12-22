#!/usr/bin/env python3
"""
构建鳄梨视觉参考素材库数据文件：data/atlas-data.js
合并来源：
  1. showheyohtaki/motion-prompt (MIT License) — 264 条（11 包，含原生简体中文与 Canvas 动画）
  2. atlas.letz.ai (LetzAI) — 527 条（333 条历史特效 + 194 条机器/AI 图像管线）
输出：window.ATLAS_DATA = { meta, packs, atlasGroups, items }
"""
import json
import os
import re

MOTION_ROOT = "/tmp/motion-prompt"
ATLAS_RAW = "/tmp/atlas_raw.json"
OUT_JS = "/home/antigravity/visual-atlas/data/atlas-data.js"

PACK_TYPE_MAP = {
    "motion": "motion",
    "motion2": "motion",
    "camera": "motion",
    "camera2": "motion",
    "lp": "motion",
    "lp2": "motion",
    "lp3": "motion",
    "ui": "motion",
    "diagram": "motion",
    "photo": "style",
    "artstyle": "style",
}

PACK_SHORT_ZH = {
    "motion": "动态图形",
    "motion2": "动态图形 II",
    "camera": "镜头与转场",
    "camera2": "镜头与转场 II",
    "photo": "摄影与光线",
    "artstyle": "画风名称",
    "lp": "网页动效",
    "lp2": "网页动效 II",
    "lp3": "网页动效 III",
    "ui": "UI 组件",
    "diagram": "图解与图表",
}

CHAPTER_ZH = {
    1: "01 边缘与特征",
    2: "02 遮罩与控制",
    3: "03 色彩与量化",
    4: "04 印刷与抖动",
    5: "05 视频与故障",
    6: "06 空间与光学",
    7: "07 滤镜与动效",
    8: "08 AI 生成管线",
}

CHAPTER_EN = {
    1: "Edge & Features",
    2: "Masks & Control",
    3: "Color & Quantization",
    4: "Print & Dither",
    5: "Video & Glitch",
    6: "Space & Optics",
    7: "Filters & Motion",
    8: "AI Pipelines",
}

# 常用视觉特效中文对照（精选高频词条，其余保留英文原名 + 中文分类说明）
EFFECT_ZH = {
    "1-bit-dithering": "1-Bit 抖动",
    "1-bit-threshold": "1-Bit 阈值二值化",
    "2-5d-parallax": "2.5D 视差空间",
    "3d-gaussian-splatting": "3D 高斯泼溅",
    "360-panorama": "360° 全景图",
    "anamorphic-lens-flare": "变形宽银幕眩光",
    "animated-gif": "动态 GIF",
    "ascii-art": "ASCII 字符画",
    "bokeh": "散景光斑（虚化）",
    "bullet-time": "子弹时间",
    "camera-obscura": "暗箱成像",
    "canny-edge-detection": "Canny 边缘检测",
    "cel-shading": "赛璐珞渲染（三渲二）",
    "chromatic-aberration": "色差 / 色散",
    "cinemagraph": "局部动态摄影",
    "color-grading": "电影调色",
    "compositing": "画面合成",
    "crt-scanlines": "CRT 扫描线",
    "cyanotype": "蓝晒法（青色印相）",
    "daguerreotype": "达盖尔银版摄影",
    "datamoshing": "数据熔解（帧错位）",
    "depth-map": "深度图",
    "depth-of-field": "景深",
    "double-exposure": "双重曝光",
    "dolly-zoom": "滑动变焦（希区柯克变焦）",
    "duotone": "双色调",
    "film-grain": "胶片颗粒",
    "fisheye-lens": "鱼眼镜头",
    "gaussian-blur": "高斯模糊",
    "glitch-art": "故障艺术",
    "halftone": "半色调网点",
    "hdr": "高动态范围（HDR）",
    "infrared-photography": "红外摄影",
    "ken-burns-effect": "肯·伯恩斯推拉效应",
    "lens-flare": "镜头眩光",
    "light-leak": "漏光效果",
    "long-exposure": "长曝光",
    "lut": "LUT 色彩查找表",
    "motion-blur": "动态模糊",
    "normal-map": "法线贴图",
    "optical-flow": "光流估计",
    "pixel-art": "像素艺术",
    "pixel-sorting": "像素排序",
    "polaroid": "宝丽来拍立得",
    "posterization": "色调分离（海报化）",
    "risograph": "Risograph 孔版印刷",
    "rotoscoping": "逐帧转描（Rotoscoping）",
    "sepia-tone": "复古褐色调",
    "slit-scan": "狭缝扫描",
    "slow-motion": "慢动作",
    "stop-motion": "定格动画",
    "tilt-shift": "移轴微缩",
    "time-lapse": "延时摄影",
    "vhs-aesthetic": "VHS 录像带质感",
    "vignette": "暗角",
    "wireframe": "线框渲染",
    "x-ray": "X 光透视",
    "zoetrope": "走马灯动画",
    "affine-texture-warping": "仿射纹理扭曲",
    "generative-image-to-video": "图生视频",
    "controlnet": "ControlNet 控制网",
    "style-transfer": "风格迁移",
    "inpainting": "局部重绘",
    "outpainting": "画面外扩",
    "super-resolution": "超分辨率放大",
    "segmentation-mask": "语义分割遮罩",
    "edge-detection": "边缘检测",
    "sobel-operator": "Sobel 边缘算子",
    "dithering": "抖动算法",
    "floyd-steinberg-dithering": "Floyd-Steinberg 误差扩散抖动",
    "bayer-dithering": "Bayer 有序抖动",
    "k-means-quantization": "K-means 色彩量化",
    "median-cut": "中位切分减色",
    "cross-processing": "负片正冲（交叉冲洗）",
    "halation": "胶片光晕（Halation）",
    "anamorphic": "变形宽银幕",
    "bloom": "辉光泛溢（Bloom）",
    "caustics": "焦散光纹",
    "chromatic-dispersion": "色散效应",
    "god-rays": "丁达尔效应（上帝之光）",
    "volumetric-lighting": "体积光",
    "dutch-angle": "荷兰角（倾斜构图）",
    "split-screen": "分屏",
    "match-cut": "匹配剪辑",
    "whip-pan": "甩镜",
    "handheld": "手持摄影感",
    "isometric": "等距视角",
    "low-poly": "低多边形",
    "voxel": "体素风格",
    "ray-tracing": "光线追踪",
    "subsurface-scattering": "次表面散射",
    "ambient-occlusion": "环境光遮蔽",
    "depth-blur": "景深虚化",
    "motion-vectors": "运动矢量",
    "pose-estimation": "姿态估计",
    "face-swap": "换脸",
    "lip-sync": "口型同步",
    "lora": "LoRA 风格微调",
    "img2img": "图生图",
    "txt2img": "文生图",
    "dreambooth": "DreamBooth 个性化微调",
    "neural-radiance-fields": "NeRF 神经辐射场",
    "photogrammetry": "摄影测量 3D 重建",
}

def is_permissive_license(text):
    if not text:
        return False
    s = str(text).lower()
    if "©" in s or "copyright holder" in s or "all rights reserved" in s:
        return False
    tokens = [
        "public domain",
        "pdm",
        "cc0",
        "cc by",
        "cc-by",
        "creative commons",
        "no restrictions",
        "scikit-image",
        "nasa / eileen collins",
    ]
    return any(t in s for t in tokens)

def abs_atlas_url(path):
    if not path:
        return ""
    if path.startswith("http://") or path.startswith("https://"):
        return path
    return "https://atlas.letz.ai" + (path if path.startswith("/") else "/" + path)

def clean_html_noise(text):
    if not text:
        return ""
    t = re.sub(r"\.mw-parser-output[^\n]*", "", str(text))
    t = re.sub(r"\s+", " ", t).strip()
    return t

def build_motion_items():
    cat = json.load(open(os.path.join(MOTION_ROOT, "api/v1/catalog.json"), encoding="utf-8"))
    meta_by_pack = {}
    for pinfo in cat["packs"]:
        pid = pinfo["pack"]
        mpath = os.path.join(MOTION_ROOT, "packs", pid, "meta.json")
        if os.path.exists(mpath):
            meta_by_pack[pid] = json.load(open(mpath, encoding="utf-8"))

    pack_list = []
    for pinfo in sorted(cat["packs"], key=lambda x: x.get("order", 99)):
        pid = pinfo["pack"]
        m = meta_by_pack.get(pid, {})
        pack_list.append({
            "id": pid,
            "order": pinfo.get("order", 99),
            "titleZh": PACK_SHORT_ZH.get(pid, m.get("title", {}).get("zh-Hans", pid)),
            "fullTitleZh": m.get("title", {}).get("zh-Hans", pid),
            "titleEn": m.get("title", {}).get("en", pid),
            "count": len(m.get("elements", [])),
        })

    items = []
    for el in cat["elements"]:
        pid = el["pack"]
        eid = el["id"]
        no = el["no"]
        m = meta_by_pack.get(pid, {})
        cat_map = {c["slug"]: c for c in m.get("categories", [])}
        cinfo = cat_map.get(el["category"], {})
        cell_index = int(no) - 1

        prompt_path = os.path.join(MOTION_ROOT, "api/v1/en/p", f"{eid}.txt")
        prompt_text = ""
        if os.path.exists(prompt_path):
            prompt_text = open(prompt_path, encoding="utf-8").read().strip()

        name_zh = el.get("name", {}).get("zh-Hans") or el.get("name", {}).get("en", "")
        name_en = el.get("name", {}).get("en", "")
        meaning_zh = el.get("meaning", {}).get("zh-Hans") or el.get("meaning", {}).get("en", "")
        ask_zh = el.get("ask", {}).get("zh-Hans") or el.get("ask", {}).get("en", "")
        use_zh = el.get("use", {}).get("zh-Hans") or el.get("use", {}).get("en", "")
        summary_zh = el.get("summary", {}).get("zh-Hans") or el.get("summary", {}).get("en", "")
        spec_list = el.get("spec", {}).get("en") or []

        if not prompt_text:
            prompt_text = f'Use "{name_en}" ({PACK_SHORT_ZH.get(pid, pid)}). {el.get("ask", {}).get("en", "")}'

        item = {
            "id": f"mp-{eid}",
            "code": f"#{eid}",
            "source": "motion",
            "pack": pid,
            "packTitleZh": PACK_SHORT_ZH.get(pid, pid),
            "groupKey": f"mp:{pid}",
            "groupTitle": PACK_SHORT_ZH.get(pid, pid),
            "groupSub": m.get("title", {}).get("zh-Hans", ""),
            "category": cinfo.get("zh-Hans") or cinfo.get("en") or el["category"],
            "categoryEn": cinfo.get("en") or el["category"],
            "kind": PACK_TYPE_MAP.get(pid, "motion"),
            "nameZh": name_zh,
            "nameEn": name_en,
            "desc": meaning_zh,
            "summary": summary_zh,
            "ask": ask_zh,
            "use": use_zh,
            "spec": spec_list[:8] if isinstance(spec_list, list) else [],
            "tags": el.get("tags", []),
            "prompt": prompt_text,
            "cellIndex": cell_index,
            "hasCanvas": True,
            "width": el.get("width", 539),
            "height": el.get("height", 208),
            "cycle": el.get("cycle", 4.7),
            "staticImg": f"assets/artstyle/style-{no}.webp" if pid == "artstyle" else "",
            "sourceUrl": f"https://showheyohtaki.github.io/motion-prompt/#{eid}",
            "license": "MIT License © 2026 Shohei Ohtaki",
            "licenseType": "mit",
        }
        items.append(item)
    return pack_list, items

def build_atlas_items():
    raw = json.load(open(ATLAS_RAW, encoding="utf-8"))
    effects = raw["effects"]
    catalog_order = {c["slug"]: i for i, c in enumerate(raw["catalog"])}
    effects.sort(key=lambda e: (
        0 if e.get("effect", {}).get("kind") == "historical" else 1,
        e.get("effect", {}).get("decade") or f"ch{e.get('effect', {}).get('chapter', 99):02d}",
        e.get("effect", {}).get("slide") or 9999,
        catalog_order.get(e.get("canonicalSlug", ""), 9999),
    ))

    items = []
    groups_seen = {}

    for idx, entry in enumerate(effects, start=1):
        eff = entry.get("effect", {})
        slug = entry.get("canonicalSlug") or entry.get("requestedSlug") or f"item-{idx}"
        kind = eff.get("kind") or "historical"
        decade = eff.get("decade")
        chapter = eff.get("chapter")

        if kind == "historical":
            gkey = f"at:dec:{decade or 'other'}"
            gtitle = f"{decade} 年代" if decade else "历史特效"
            gsub = "历史视觉特效（1820s–2020s）"
            cat_label = decade or "历史"
            badge_code = f"H-{eff.get('slide', idx):03d}" if isinstance(eff.get("slide"), int) else f"H-{idx:03d}"
        else:
            ch_num = int(chapter) if chapter else 0
            gkey = f"at:ch:{ch_num:02d}"
            gtitle = CHAPTER_ZH.get(ch_num, f"章节 {ch_num}")
            gsub = CHAPTER_EN.get(ch_num, "Machine Image Atlas")
            cat_label = CHAPTER_ZH.get(ch_num, "机器/AI 管线")
            badge_code = f"M-{idx:03d}"

        groups_seen[gkey] = {
            "key": gkey,
            "title": gtitle,
            "sub": gsub,
            "kind": kind,
            "count": groups_seen.get(gkey, {}).get("count", 0) + 1,
        }

        en_title = eff.get("title") or eff.get("name") or slug.replace("-", " ").title()
        zh_title = EFFECT_ZH.get(slug, "")

        # Extract Identify / Principle / Example / Try it out
        body_map = {}
        for block in (eff.get("body") or []):
            if isinstance(block, dict) and block.get("label"):
                body_map[block["label"].strip()] = str(block.get("text") or "").strip()

        identify = body_map.get("Identify", "")
        principle = body_map.get("Principle", "")
        example = body_map.get("Example", "")
        try_it = body_map.get("Try it out", "")
        fun_fact = str(eff.get("funFact") or "").strip()
        dating = str(eff.get("dating") or "").strip()
        prompt = str(entry.get("prompt") or "").strip()

        # Pick best permissive image (never steal © or unlabeled Atlas AI art)
        hero_src = abs_atlas_url(eff.get("image"))
        hero_credit = clean_html_noise(eff.get("credit"))
        chosen_img = ""
        chosen_lic = ""
        chosen_artist = ""
        chosen_page = abs_atlas_url(entry.get("article") or f"/effect/{slug}")
        lic_type = "link_only"

        if hero_src and is_permissive_license(hero_credit):
            chosen_img = hero_src
            chosen_lic = hero_credit
            chosen_artist = hero_credit.split("·")[0].strip()[:80]
            lic_type = "permissive"
        else:
            for g in (entry.get("gallery") or []):
                glic = clean_html_noise(g.get("license"))
                gsrc = abs_atlas_url(g.get("src"))
                if gsrc and is_permissive_license(glic):
                    chosen_img = gsrc
                    chosen_lic = glic
                    chosen_artist = clean_html_noise(g.get("artist"))[:80]
                    if g.get("page"):
                        chosen_page = abs_atlas_url(g.get("page"))
                    lic_type = "permissive"
                    break

        if not chosen_lic:
            chosen_lic = hero_credit or "Rights vary — view original Atlas page"

        summary_desc = identify or eff.get("caption") or dating or f"{en_title} visual effect."
        display_zh = zh_title if zh_title else en_title

        items.append({
            "id": f"at-{slug}",
            "code": badge_code,
            "source": "atlas",
            "pack": gkey,
            "packTitleZh": gtitle,
            "groupKey": gkey,
            "groupTitle": gtitle,
            "groupSub": gsub,
            "category": cat_label,
            "categoryEn": gsub,
            "kind": kind,
            "nameZh": display_zh,
            "nameEn": en_title if zh_title else (f"{dating}" if dating else gtitle),
            "copyName": en_title,
            "desc": summary_desc,
            "dating": dating,
            "principle": principle,
            "example": example,
            "tryIt": try_it,
            "funFact": fun_fact,
            "tags": [t for t in [kind, decade or "", CHAPTER_EN.get(int(chapter), "") if chapter else "", eff.get("fontCategory", "")] if t],
            "prompt": prompt,
            "hasCanvas": False,
            "thumbUrl": chosen_img,
            "thumbPage": chosen_page,
            "artist": chosen_artist,
            "sourceUrl": abs_atlas_url(entry.get("article") or f"/effect/{slug}"),
            "license": chosen_lic,
            "licenseType": lic_type,
        })

    return list(groups_seen.values()), items

def main():
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    packs, motion_items = build_motion_items()
    atlas_groups, atlas_items = build_atlas_items()
    all_items = motion_items + atlas_items

    perm_thumbs = sum(1 for i in atlas_items if i["thumbUrl"])
    payload = {
        "meta": {
            "total": len(all_items),
            "motionCount": len(motion_items),
            "atlasCount": len(atlas_items),
            "atlasHistoricalCount": sum(1 for i in atlas_items if i["kind"] == "historical"),
            "atlasDigitalCount": sum(1 for i in atlas_items if i["kind"] == "digital"),
            "atlasPermissiveThumbs": perm_thumbs,
        },
        "packs": packs,
        "atlasGroups": atlas_groups,
        "items": all_items,
    }

    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// 自动生成的数据文件：请勿手改结构，如需新增条目可直接追加到 items 数组。\n")
        f.write("window.ATLAS_DATA = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    size_kb = os.path.getsize(OUT_JS) / 1024
    print(f"Wrote {OUT_JS} ({size_kb:.1f} KB)")
    print("META:", json.dumps(payload["meta"], ensure_ascii=False))

if __name__ == "__main__":
    main()
