"""Prepare the Pirates One photography for the app.

Usage:
    python3 -I prepare_photos.py <masters_dir> [--crest crest.webp] [--kit kit.jpg]

<masters_dir> holds the 60 PNG masters generated from the "Orlando Pirates One
Cinematic Photography Prompt Library" (GPT Image 2.5, 1K), named with the
library's convention OP1_<SECTION>_<NNN>_<SHORT-NAME>_<RATIO>_v01.png.

Writes ../photos/NNN.webp (re-encoded, metadata stripped, sized for phones and
desktop) and ../photos/photos.json (title, section, ratio, alt text, where the
app uses it, review flags). With --crest/--kit, also writes the brand files the
build embeds into ../brand/ (kept out of git: club-supplied artwork).
"""
import argparse
import json
import pathlib
import re
import sys

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent

# id: (alt text, where the app uses it, review flag or "")
META = {
    "001": ("Supporters in black-and-white scarves look up at the floodlights in a stadium at night", "Home hero", ""),
    "002": ("Three generations of a family in striped scarves smile at a phone on the sofa", "Home · stories", ""),
    "003": ("Supporter in a black jumper smiles at his phone in a city café", "Home · stories", ""),
    "004": ("Friends get ready at home: one checks a phone, one holds a striped scarf, one pours juice", "Home · stories · Matchday timeline", ""),
    "005": ("Teenager and his father smile while watching from the stands", "Home · family and next generation", ""),
    "006": ("Supporter abroad messaging on a phone while a match plays on the TV, city lights behind him", "Home · Buccaneers abroad", "His green-and-gold shirt reads as a national-team jersey, not black-and-white supporter styling. Regenerate before approval."),
    "007": ("Supporters in black and white walk through a sunny city street towards the stadium", "Home · the club and the city", ""),
    "008": ("Supporter in a black beanie sits quietly in the stands holding a grey scarf", "Home · editorial portrait", ""),
    "009": ("Supporters in dark jackets react in packed stands under floodlights at dusk", "Match Centre header", ""),
    "010": ("Player in a black kit dribbles past an opponent in white on a floodlit pitch", "Match Centre · live match", "A small logo on the chest of the player in black resembles a sportswear mark. Check at full size, then retouch or regenerate."),
    "011": ("Players in black walk down the tunnel towards the floodlit pitch", "Home next-match card · fixture detail", ""),
    "012": ("Players in black training tops huddle with their hands joined", "Match Centre · squad", ""),
    "013": ("Goalkeeper in green dives full stretch to tip the ball away", "Match Centre · key moment", ""),
    "014": ("Supporters celebrate with scarves raised high in the stands", "Match Centre · goal moment", ""),
    "015": ("Player in a black training top stands on the touchline in late-afternoon light", "Match Centre · player profile", "Three stripes on the sleeve resemble a sportswear brand mark. Regenerate before approval."),
    "016": ("Players in black sprint through a training drill on a sunny pitch", "Match Centre · club news", ""),
    "017": ("Women's match: a player in black strikes the ball as an opponent in white closes in", "Match Centre · women's team", ""),
    "018": ("Coach works with young players on a training pitch", "Match Centre · academy", "Shows children. Club safeguarding and guardian consent are needed before any real-person production."),
    "019": ("Hand holding a phone with a blank screen in the stands", "Matchday · tickets", ""),
    "020": ("Three supporters plan matchday together at a kitchen table", "Matchday · planner", ""),
    "021": ("Friends greet each other outside the stadium", "Matchday · bring your crew", ""),
    "022": ("Supporters in black and white walk past city buses towards the stadium", "Matchday · getting there", "Stripes on one shirt's shoulder resemble a sportswear brand mark. Regenerate before approval."),
    "023": ("A supporter using a wheelchair and a companion arrive at the stadium", "Matchday · accessibility", ""),
    "024": ("Supporters walk along a wide path towards a modern stadium at sunset", "Matchday · venue guide", ""),
    "025": ("Supporters ask for directions at an information point inside the entrance", "Matchday · entry", ""),
    "026": ("Staff member helps a supporter at a help desk", "Matchday · help and safety", ""),
    "027": ("Supporters walk through a wide, bright stadium concourse", "Matchday · inside the venue", ""),
    "028": ("Vendor hands food across a counter to a supporter, the pitch behind", "Matchday · food and drink", "Three white stripes on the customer’s jacket shoulder resemble a sportswear brand mark. Regenerate before approval."),
    "029": ("Family with three children meet up in the concourse", "Matchday · family", ""),
    "030": ("Supporters leave the stadium together at dusk", "Matchday · after the final whistle", ""),
    "031": ("Smiling supporter in a cream jumper sits on a rooftop above the city", "Profile", ""),
    "032": ("Supporter holds a phone and a blank membership card", "Passport · membership", ""),
    "033": ("Black notebook, phone, scarf and a coin on a dark slate surface", "Passport hero", ""),
    "034": ("Staff member hands a small gift box to a smiling supporter across a counter", "Passport · rewards", ""),
    "035": ("Supporter browses black-and-white scarves and shirts in a shop", "Official Shop", ""),
    "036": ("Black-and-white knitted supporter scarf with a fringe on a dark background", "Official Shop · scarf", ""),
    "037": ("Hands hold a phone with a blank screen beside a scarf and a coffee", "Official Shop · handoff", ""),
    "038": ("Two women share a warm moment in a bright room", "Passport · recognition", ""),
    "039": ("Friends crowd around a phone at a table with snacks and a football", "Fan Zone", ""),
    "040": ("Supporters at a watch party lean towards a big screen", "Community · watch parties", ""),
    "041": ("Smiling supporter takes a photo with his phone in the stands", "Fan Moments", ""),
    "042": ("Supporters gather on a hillside at sunset to watch a community match", "Community", ""),
    "043": ("Father and son play a quiz on a tablet on the sofa", "Fan Zone · quiz", ""),
    "044": ("Support agent in a headset smiles while helping a caller", "Ask Pirates · help", ""),
    "045": ("Friends, including a wheelchair user, chat at a community event", "Community · accessible community", "Stripes on one jacket's sleeve resemble a sportswear brand mark. Regenerate before approval."),
    "046": ("Branch organiser shares information on a tablet with supporters at a table", "Community · branches", ""),
    "047": ("Three people talk calmly around a table", "Community · community code", ""),
    "048": ("Two staff members give directions to supporters in the concourse", "Matchday · help on the day", ""),
    "049": ("A guest gestures while speaking in a dark interview studio", "Pirates TV", ""),
    "050": ("Two hosts record a podcast with microphones and headphones", "Pirates Audio", ""),
    "051": ("Close-up of football boots being laced on the grass before a match", "Pirates TV · the story behind the match", "Tonal stripes on the side of the boots resemble a sportswear brand mark. Retouch or regenerate."),
    "052": ("Coach and girls train with footballs on a community pitch", "Club Impact · women and girls", "Shows children. Club safeguarding and guardian consent are needed before any real-person production."),
    "053": ("Coach leads a group of children in a football drill", "Club Impact · development", "Shows children: club safeguarding and guardian consent are needed before any real-person production. A small logo on the coach’s jacket also resembles a sportswear mark."),
    "054": ("Staff hand drinks to supporters at a matchday kiosk", "Partner World", "Lettering on the building behind reads like signage. Retouch before approval."),
    "055": ("A large group of supporters in black and white smile together, mountains behind", "Club Impact · supporter stories", "Stripes on the older man’s jacket shoulder resemble a sportswear brand mark. Regenerate before approval."),
    "056": ("Editor reviews notes at a desk with a laptop and camera", "Club console · publishing", ""),
    "057": ("Operations team works in front of a wall of match screens", "Club console · matchday operations", ""),
    "058": ("Moderator reviews content on a tablet", "Club console · moderation", ""),
    "059": ("Team reviews charts in a campaign planning meeting", "Club console · campaigns", ""),
    "060": ("Supporters walk towards a stadium at sunset, a wheelchair user among them", "More · closing brand hero", ""),
}

TITLES = {
    "001": "The Buccaneers — national app hero", "002": "One club, many generations",
    "003": "The supporter in everyday life", "004": "A match begins at home",
    "005": "The next generation of supporters", "006": "The far-away Buccaneer",
    "007": "The club is part of the city", "008": "A quiet moment before the noise",
    "009": "Floodlights and anticipation", "010": "The game in motion", "011": "The team walkout",
    "012": "The team huddle", "013": "The decisive save", "014": "The goal celebration from the stands",
    "015": "Captain’s focus", "016": "Training ground intensity", "017": "Women’s football in action",
    "018": "Academy development", "019": "Ticket journey — phone in hand",
    "020": "The matchday planner at home", "021": "Bring your crew",
    "022": "Getting there — public transport", "023": "Accessible matchday arrival",
    "024": "Venue exterior — arrival point", "025": "The entry experience",
    "026": "A helpful human at the venue", "027": "Inside the concourse",
    "028": "Food and refreshment service", "029": "Family meeting point", "030": "After the final whistle",
    "031": "A supporter profile portrait", "032": "Digital membership — the personal moment",
    "033": "Passport progress — earned through attendance", "034": "A meaningful reward moment",
    "035": "The supporter shop — browsing", "036": "The detail of a supporter scarf",
    "037": "Shop handoff on mobile", "038": "Supporter recognition", "039": "The Fan Zone with friends",
    "040": "A watch party together", "041": "Capture your Fan Moment",
    "042": "The community around the club", "043": "A family football quiz",
    "044": "Ask Pirates — human support", "045": "Accessible supporter community",
    "046": "Branch organiser sharing verified information", "047": "A safe community conversation",
    "048": "Club help on matchday", "049": "Pirates TV — interview portrait",
    "050": "Pirates Audio — podcast conversation", "051": "The story behind the match",
    "052": "Women and girls in community football", "053": "Community football development",
    "054": "Partner experience — a useful activation", "055": "Supporter stories across the country",
    "056": "Editorial producer at work", "057": "Matchday operations team",
    "058": "Content approval and moderation", "059": "Campaign planning and supporter insight",
    "060": "A club built around its people",
}

SECTIONS = {"HOME": "Brand world, Home and editorial", "MATCHCENTRE": "Football, teams and Match Centre",
            "MATCHDAY": "Matchday, tickets and venue guidance", "PASSPORT": "Profile, membership and Buccaneer Passport",
            "FANZONE": "Fan Zone, community and supporter service", "MEDIA": "Media, Club Impact, partners and operations"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("masters")
    ap.add_argument("--crest")
    ap.add_argument("--kit")
    a = ap.parse_args()
    out = ROOT / "photos"
    out.mkdir(exist_ok=True)
    files = sorted(pathlib.Path(a.masters).glob("OP1_*_v01.png"), key=lambda p: p.name.split("_")[2])
    if len(files) != 60:
        sys.exit(f"expected 60 masters, found {len(files)}")
    old = {}
    if (out / "photos.json").exists():  # keep prompt-library fields added after the first run
        old = {x["id"]: x for x in json.loads((out / "photos.json").read_text("utf8"))["photos"]}
    photos = []
    for f in files:
        m = re.match(r"OP1_([A-Z]+)_(\d{3})_(.+)_(\d+x\d+)_v01\.png$", f.name)
        sec, num, slug, ratio = m.groups()
        im = Image.open(f).convert("RGB")
        w, h = im.size
        box = (1200, 1200) if w > h else (840, 1120) if w < h else (960, 960)
        im.thumbnail(box, Image.LANCZOS)
        im.save(out / f"{num}.webp", "WEBP", quality=70, method=6)
        alt, use, flag = META[num]
        photos.append({"id": num, "title": TITLES[num], "section": SECTIONS[sec], "ratio": ratio.replace("x", ":"),
                       "width": im.width, "height": im.height, "alt": alt, "use": use, "flag": flag,
                       "source": f.name, "bytes": (out / f"{num}.webp").stat().st_size,
                       **{k: old.get(num, {})[k] for k in ("placement", "camera", "lens", "prompt") if k in old.get(num, {})}})
    (out / "photos.json").write_text(json.dumps({
        "library": "Orlando Pirates One Cinematic Photography Prompt Library (60 assets)",
        "model": "GPT Image 2.5, 1K, high quality, via Higgsfield",
        "status": "AI-generated concept photography. Illustrative only: not club photography, not real people.",
        "photos": photos}, indent=1, ensure_ascii=False) + "\n", "utf8")
    print(f"wrote {len(photos)} photos, {sum(p['bytes'] for p in photos) / 1048576:.2f} MB")

    brand = ROOT / "brand"
    brand.mkdir(exist_ok=True)
    if a.crest:
        c = Image.open(a.crest).convert("RGBA")
        c.thumbnail((512, 512), Image.LANCZOS)
        c.save(brand / "crest.webp", "WEBP", quality=90, method=6)
        c.save(brand / "crest.png", optimize=True)
        print("wrote brand/crest.webp and crest.png")
    if a.kit:
        k = Image.open(a.kit).convert("RGB")
        W, H = k.size
        k = k.crop((int(.30 * W), int(.20 * H), int(.70 * W), int(.70 * H)))  # jersey and shorts, no face
        k.thumbnail((720, 900), Image.LANCZOS)
        k.save(brand / "kit.webp", "WEBP", quality=78, method=6)
        print("wrote brand/kit.webp")


if __name__ == "__main__":
    main()
