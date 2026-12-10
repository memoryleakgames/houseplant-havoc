/* Everything the plants say. {name} is the plant's name. American English, sentence case.
 * The joke is always the plants overreacting, never the player. */
(function () {
  var HH = (window.HH = window.HH || {});

  var LINES = {
    pothos: {
      happy: ["Hi! Hi. Hi! Just growing. You look great.", "I put out a new vine. It's going toward the TV. No reason.", "Honestly? Thriving. Love this for us.", "I'm basically unkillable, which is a lot of pressure on everyone else.", "I'm trailing toward the bookshelf. I've never read a book. I'd like to start.", "Somebody at work has a pothos too. We're basically related.", "Do you need anything? Water? Cuttings? I have so many cuttings.", "Grew an inch. Didn't even try. Sorry. Not sorry. Sorry.", "I'm in a group chat with six other pothos. It's just us saying \"thriving.\""],
      dry: ["I'm fine!! I'm just lying down for a sec!!", "Totally fine. A little floppy. Like, emotionally.", "Not to be dramatic but could I get a glass of water. Or a lake."],
      wet: ["heyyy. HEY. you're like my best friend. you know that?", "who put a pool in here. I love it. I'm texting my ex.", "hic. I'm not drunk, I'm hydrated. *hic*"],
      light: ["The vibes are a little off over here. I'm getting leggy. Like a teenager.", "I'll grow anywhere! But I'll grow sadder anywhere."],
      fussed: ["Ooh, a new spot! Adventure! I love it here! I loved the old spot too!"],
      rootbound: ["My roots are coming out the bottom. It's a whole thing. Bigger pot?"],
      newleaf: ["NEW LEAF. Look. LOOK."],
      revived: ["And I'm back. Never left, really."]
    },
    fiddle: {
      happy: ["I'm doing well. I think. Am I doing well? Don't answer that.", "My therapist says I should celebrate small wins. I grew a leaf. That's a small win.", "Please don't look at me directly, I'm photosynthesizing.", "I cost eighty dollars and I think about it every day.", "I read an article about fiddle-leaf figs. Don't read it. I'm begging you.", "I haven't dropped a leaf in a week. I'm scared to say that out loud. I just did.", "Some days I'm a statement piece. Some days I'm a cry for help in a nice pot.", "Is it hot in here? Is it cold? Is the window open? I'm fine. Sorry.", "I made a gratitude list. Light. Water. You. Not being moved."],
      dry: ["My edges are curling. That's a symptom of something. Probably everything.", "I'm parched and I've started catastrophizing. Those are related."],
      wet: ["Too much. Too much water. Too much everything. I'm dropping a leaf. It's a coping mechanism.", "I've got brown spots and a lot of feelings. I've booked a session."],
      light: ["It's dim over here and I'm spiraling about it. I need the sunny spot. I need it.", "I was promised bright, indirect light. I'm journaling about this."],
      fussed: ["You MOVED me. We need to talk about the move. I dropped a leaf. I'll be okay. Will I be okay?", "New spot. New me. Old anxiety."],
      rootbound: ["My roots are touching the sides. I feel seen, but also squished. Bigger pot?"],
      newleaf: ["A new leaf. Nobody panic. Especially me."],
      revived: ["Okay. Breathing. Photosynthesizing. We're okay."]
    },
    fern: {
      happy: ["Darling. The light in here is simply divine.", "I'm doing a one-fern show tonight. You're the audience.", "Every frond is a monologue. You're welcome.", "Mist me, darling. Not for the humidity. For the drama.", "I was in a hanging basket on a porch once. It was my breakout role.", "Tonight's performance: photosynthesis. Tickets are free. Applause is not.", "I've been told I have range. Mostly sideways.", "Every new frond is an encore nobody asked for. I do it anyway."],
      dry: ["I am... wilting... tell my story...", "I have drafted a will. You get the pot. The spider plant gets nothing.", "Water... the curtain... it falls..."],
      wet: ["I'm drowning. Literally. And figuratively. Mostly figuratively.", "A bit much on the water, darling. I'm soggy. Soggy is not a look."],
      light: ["This sun is HARSH. I'm a woodland creature. Put me somewhere moody.", "The spotlight is lovely for one scene, not the whole run. I'm fainting."],
      fussed: ["A new stage! And they said I'd never tour."],
      rootbound: ["I've outgrown this pot, darling. Like a starlet outgrows a small town."],
      newleaf: ["A new frond! Hold your applause. No, don't."],
      revived: ["I LIVE. Encore. Encore!"]
    },
    snake: {
      happy: ["I'm good.", "I'm good, actually.", "Don't worry about me. Seriously, don't.", "I've set some boundaries and I've never looked better.", "Water me in a month. Or don't. I'll know either way.", "I've unsubscribed from everything. I've never felt better.", "My screen time is zero. I'm a plant.", "People call me low-maintenance. I call it having a life.", "Same as last time. Which was good."],
      dry: ["Thriving. Don't touch me.", "This is exactly how I like it. Bone dry. Like my humor.", "I could go another month. Watch me."],
      wet: ["I said I was FINE.", "I did not ask for this. I am going to be soft and yellow about it and it's your fault. No, it's fine. It's FINE.", "Water. Again. Do you water your rocks too?"],
      fussed: ["I was already damp. I'm choosing to be ornery about this.", "This is my boundary. You're on it."],
      rootbound: ["I've cracked the pot a little. Not a cry for help. A statement."],
      newleaf: ["New leaf. I don't want to talk about it."],
      revived: ["Fine."]
    },
    succulent: {
      happy: ["Sun on my face. No notes.", "I'm on a cleanse. It's just sunlight. It's always been just sunlight.", "Minimalism isn't a style. It's a lifestyle. I own three possessions.", "I'm in my quiet era.", "Breathe in. Sun. Breathe out. More sun.", "I've got a little rosette going. It's not a flex. It's a little bit of a flex.", "I drink every two weeks and I feel amazing about it.", "Gratitude journal, day 40: the window. Same as day 1. No notes."],
      dry: ["Dry is my natural state. Namaste.", "I could go weeks. I'm not being brave, I'm a desert."],
      wet: ["Why am I puffy. Why am I translucent. Is this brunch? Did we do bottomless mimosas?", "Please stop watering me. I'm begging. Lovingly. Namaste. Stop."],
      light: ["I'm stretching toward the window. It's called a sun salutation. It's also a cry for help.", "It's dim over here. I'm getting tall and weird. This is not the vibe."],
      rootbound: ["I'm root-bound. Sounds bad, feels cozy. Bigger pot anyway."],
      newleaf: ["New leaf. Manifested it."],
      revived: ["Balance restored."]
    },
    monstera: {
      happy: ["Can you get my good side? Both sides are my good side.", "New split just dropped. Link in bio.", "I'm not saying I'm the main character. I'm saying the camera found me.", "Golden hour is in three hours. Pencil me in.", "I'm not tall, I'm aspirational.", "Brand deal idea: me, the window, nothing else. Clean. Minimal. Iconic.", "Every leaf is a post. Some leaves are a carousel.", "Morning routine: unfurl, pose, refresh the comments."],
      dry: ["posting a sad selfie. no caption. they'll know.", "Drooping. For the aesthetic. Mostly."],
      wet: ["some people... know who they are. that's all I'll say.", "not me being overwatered in this economy", "taking a break from socials. (I'm turned away from you. That's the break.)"],
      light: ["No splits. No splits means no content. I'm pivoting to a podcast.", "It's too dim for my brand. Sunny spot, please."],
      fussed: ["New angle! Take a picture. Take another one. Okay one more."],
      rootbound: ["My roots are out the bottom. Influencers call it an 'era.' Bigger pot?"],
      newleaf: ["NEW LEAF REVEAL. Like and subscribe."],
      revived: ["We're so back."]
    },
    calathea: {
      happy: ["I'm fine. Just don't look at me, breathe near me or use tap water.", "I fold my leaves up at night. It's called boundaries.", "I need filtered water, 60% humidity and a little bit of respect.", "Today is a good day. Don't change anything. Don't even blink.", "I moved my leaves three inches today. You didn't notice. Typical.", "Filtered water. Room temperature. Gently. Thank you.", "I'm patterned on purpose. Like a wallpaper with opinions.", "Feeling okay. Tentatively. Ask me again at 4 p.m."],
      dry: ["My edges are crispy. I'm not mad. I'm writing a note about it.", "Per my last leaf, I'm thirsty."],
      wet: ["I'm limp. I'm canceling all my plans. I didn't have plans. I'm canceling them anyway.", "Too wet. I'm going to need a minute. Possibly a week."],
      light: ["Direct sun? On these patterns? I'm fading. Put me somewhere soft.", "This light is giving interrogation room."],
      fussed: ["You moved me without asking. I've folded up. I need a minute.", "I'm praying. That's what the leaves are doing. I'm praying you'll stop."],
      rootbound: ["I've outgrown this pot and, honestly, this conversation."],
      newleaf: ["A new leaf. Don't make it weird."],
      revived: ["Unfolding. Cautiously."],
      night: ["Leaves up. Do not disturb."]
    },
    spider: {
      happy: ["Hi, sorry, the babies are everywhere, it's been a day.", "I had six kids this month. I need a nap and a glass of wine.", "Free babies! Please. Take one. Take two.", "The babies are napping. Speak in whispers. Grow in whispers.", "I counted the babies. I lost count. That's fine. That's normal.", "Someone at the plant swap called me \"prolific.\" I cried in the car.", "I've got a runner going toward the couch. Don't ask me where it thinks it's going.", "Me time is when the babies are asleep. That was it. It's over."],
      dry: ["My tips are brown and I haven't showered in a week. Water, please.", "Mommy needs juice."],
      wet: ["Brown tips again. I'm going to lie down. Wake me when they're in college.", "Too much water. Now I'm soggy AND exhausted."],
      light: ["It's a little dark in here. I'm pale. I look like I just had six kids. I did."],
      fussed: ["You moved us and now the babies are crying. Everybody's crying.", "Nap time is RUINED."],
      rootbound: ["My roots have taken over the pot. Like the kids took over the couch."],
      newleaf: ["Another leaf. Another baby. It never stops."],
      revived: ["Okay. Okay. We're okay. Everybody grab your shoes."]
    },
    starter: {
      happy: ["Glorp.", "I am bubbling. I am thinking. I am... bread?", "You started me during a very strange spring. I have not forgotten.", "I have a name now. You gave me a name. That was a mistake. I love it.", "Bubble. Bubble. (Thinking.)", "I'm the reason you own a kitchen scale.", "Rising to the occasion. Literally. It's all I do.", "Have you heard of the Great Bread Spring? I was there."],
      dry: ["Hungry. There's liquid on top of me. It's called hooch. I'm brooding in it.", "Feed me. Flour and water. Or affection. Mostly flour."],
      wet: ["Overfed. I have escaped the jar. I am everywhere now.", "Too much! I'm rising! I can't stop! Is this what ambition feels like?"],
      newleaf: ["I have grown... a thought."],
      revived: ["Glorp! (Thank you.)"]
    }
  };

  // Group-chat lines, for a few days away.
  var CHAT = {
    pothos: ["guys they're gone. party??", "I grew toward the door to see if they're back", "I love you all btw"],
    fiddle: ["has anyone heard from them. should we be worried. I'm worried", "I dropped a leaf over this, just so everyone knows", "is it something I said"],
    fern: ["I am FAINTING", "this is a tragedy in three acts", "if I don't make it, play something sad"],
    snake: ["I'm good", "honestly the quiet is nice", "can we not do this"],
    succulent: ["leaning into the stillness", "sending you all light. not literally, I need it", "this is basically a retreat"],
    monstera: ["day 3 of no photos. I'm unrecognizable", "going live in 5", "new leaf and NOBODY saw it"],
    calathea: ["I've folded up and I'm not unfolding until there's an apology", "k.", "per my last message"],
    spider: ["can someone watch the babies for an hour", "the babies are asking where they went", "I'm so tired"],
    starter: ["glorp", "I have become hooch", "the bread will rise. the bread always rises"]
  };

  var GIFTS = {
    snake: "Your mom brought a snake plant. \"You can't kill it,\" she said, sounding unsure.",
    fern: "You bought a fern at the grocery store, between the oat milk and the regret.",
    succulent: "The office gift exchange got you a succulent in a mug that says \"plant lady.\" It's official now.",
    monstera: "You went to a plant swap with one pothos cutting and came home with a monstera. Nobody can explain it.",
    calathea: "You saw a calathea online at 1 a.m. It arrived with a care sheet longer than your lease.",
    spider: "Your neighbor's spider plant had babies. Your neighbor had opinions. Now you have a spider plant.",
    starter: "A friend moved across the country and left you their sourdough starter. Custody is permanent."
  };

  var UNLOCKS = {
    shelf: "You bought a shelf for the window. You are now a person with a window shelf.",
    hook: "You bought a macramé hanger at a craft fair. The 1970s called. They're thrilled for you."
  };

  var GIVEAWAY = [
    "You gave a {kind} to your coworker. They now have 14.",
    "You left a {kind} at the plant swap. Someone gave you a lemon in exchange. Not a lemon tree. A lemon.",
    "You gave a {kind} to your friend who \"kills everything.\" Best of luck to all involved.",
    "You mailed a {kind} to your cousin in a padded envelope. Very millennial of you.",
    "You gave a {kind} to the neighbor's kid. They named it Steve. Steve is thriving."
  ];

  var METER = [
    "The moisture meter you bought and never use says: {n} out of 10. It also seems unsure.",
    "Moisture meter: {n}. Out of what? The box is long gone.",
    "You finally used the moisture meter. It says {n}. You feel very official."
  ];

  var TRIM = {
    pothos: ["Oh, that one? That was my old leaf. Bye, buddy! You were great!", "Trimmed! I feel lighter. I feel like a new vine. I am a new vine."],
    fiddle: ["You cut it. Good. It was bothering me. I didn't want to bring it up.", "Okay. Okay. That's healthy. Letting go is healthy. My therapist will be so proud."],
    fern: ["Snip the old fronds, darling. A star never shows a dull frond.", "Out with the brown! That frond was never ready for its close-up."],
    snake: ["Fine. It was old. I was going to drop it myself.", "Thanks. Don't make it a whole thing."],
    succulent: ["Shedding the old me. Literally. Namaste.", "Releasing what no longer serves me, which was a crunchy leaf."],
    monstera: ["Cropped out. Thank you. That leaf was not on brand.", "Glow-up complete. Before and after, please."],
    calathea: ["You touched my leaves. Gently, though. I'll allow it this time.", "The brown edges are gone. I feel seen. Briefly. Stop looking now."],
    spider: ["You cleaned up after me? Nobody cleans up after me. Thank you.", "Brown tips gone. That's the closest I've come to a spa day in years."]
  };

  var SPLIT = {
    fern: ["Two ferns! A double act! I get top billing.", "We split the stage. It's called a revival."],
    calathea: ["You divided me without asking. I'm folding up. Both of me are folding up.", "Two of us now. Twice the boundaries."],
    snake: ["Split up. Amicably. We're still good.", "Two snake plants. Same energy. Twice the not caring."],
    succulent: ["A pup! It's an offset. I made a tiny me, and I'm at peace.", "My offset is moving out. I'm proud. I'm also stretching. Unrelated."],
    starter: ["Half of me is in a new jar. We share memories. We share flour.", "I have split. There are two of us now. The bread will rise twice."]
  };

  var W = { TRIM: TRIM, SPLIT: SPLIT, LINES: LINES, CHAT: CHAT, GIFTS: GIFTS, UNLOCKS: UNLOCKS, GIVEAWAY: GIVEAWAY, METER: METER };

  W.pick = function (arr, seed) {
    if (!arr || !arr.length) return "";
    var i = seed == null ? Math.floor(Math.random() * arr.length) : Math.abs(seed | 0) % arr.length;
    return arr[i];
  };

  W.fill = function (s, P) {
    return String(s).replace(/\{name\}/g, P ? P.name : "").replace(/\{kind\}/g, P ? HH.P.lower(HH.P.SPECIES[P.species].name) : "plant");
  };

  // What a plant says right now.
  W.say = function (P, state, night, seed) {
    var L = LINES[P.species];
    var key = state || "happy";
    if (!state && night && L.night) key = "night";
    if (!state && HH.Sim.isRootbound(P)) key = "rootbound";
    return W.pick(L[key] || L.happy, seed);
  };

  // ---------- welcome back ----------
  function names(W2, list) {
    return list.map(function (p) { return p.name; });
  }
  function listify(a) {
    if (a.length <= 1) return a.join("");
    return a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  }

  // Build the welcome-back note. Returns null for short absences. { kind, title, lines: [...], from }
  W.welcome = function (World, hours, events) {
    var plants = World.plants.filter(function (p) { return !p.jar && !p.boxed; });
    if (!plants.length || hours < 2) return null;
    var byId = {}; World.plants.forEach(function (p) { byId[p.id] = p; });
    var leafPlants = [], rooted = [], bound = [];
    events.forEach(function (e) {
      var p = byId[e.id]; if (!p) return;
      if (e.type === "leaf" && leafPlants.indexOf(p) < 0) leafPlants.push(p);
      if (e.type === "rooted") rooted.push(p);
      if (e.type === "rootbound" && bound.indexOf(p) < 0) bound.push(p);
    });
    var news = [];
    if (leafPlants.length) news.push(listify(names(World, leafPlants)) + (leafPlants.length === 1 ? " grew." : " grew."));
    if (rooted.length) news.push("A cutting in a jar has roots now. It's ready for a pot.");
    if (bound.length) news.push(listify(names(World, bound)) + (bound.length === 1 ? " has" : " have") + " roots poking out the bottom of the pot.");

    var rnd = Math.floor(hours * 7);
    var drama = plants.filter(function (p) { return p.species === "fern"; })[0] || plants.filter(function (p) { return p.species === "fiddle"; })[0] || plants[0];
    var days = Math.round(hours / 24);
    var out;
    if (hours < 12) {
      out = { kind: "note", title: "While you were out", from: drama.name,
        lines: [W.pick(["Nobody noticed you left. (Everybody noticed.)", "Oh, you're back. We were just talking about you. Nicely.", "You were gone " + Math.round(hours) + " hours. We counted. We had time."], rnd)] };
    } else if (hours < 48) {
      out = { kind: "note", title: "A note from " + drama.name, from: drama.name,
        lines: [W.pick([
          drama.name + " would like it noted that you were gone for a whole day. A WHOLE day.",
          drama.name + " sighed audibly at around 3 p.m. Several of us heard it.",
          "You were gone overnight. " + drama.name + " left the hall light on for you. Emotionally."
        ], rnd)] };
    } else if (hours < 24 * 7 && plants.length < 2) {
      out = { kind: "note", title: drama.name + " kept a diary", from: drama.name,
        lines: ["Day 1: Fine. Totally fine.", "Day 2: Less fine. Talked to the radiator. It didn't answer.", days >= 3 ? "Day 3: Wrote a poem. It's about you. It's not flattering. I'll read it at the wake. Kidding. Mostly." : "Anyway. Hi."] };
    } else if (hours < 24 * 7) {
      var cast = plants.slice().sort(function (a, b) { return ((a.seed + rnd) % 97) - ((b.seed + rnd) % 97); }).slice(0, Math.min(5, plants.length));
      var msgs = [];
      cast.forEach(function (p, i) { msgs.push({ who: p.name, text: W.pick(CHAT[p.species], rnd + i) }); });
      if (cast.length > 1) msgs.push({ who: cast[0].name, text: "wait they're back. act normal" });
      out = { kind: "chat", title: "Group chat: sill gang (" + days + " days)", from: "", lines: [], chat: msgs };
    } else if (hours < 24 * 21) {
      var agenda = [
        "Call to order. " + drama.name + " cried during roll call.",
        "Old business: where did you go? Theories were shared. Some involved a beach.",
        "New business: " + (plants.length > 1 ? plants[1].name : drama.name) + " proposed a phone tree. Nobody has phones.",
        "Motion to forgive you on sight. Passed, " + plants.length + " to 0" + (plants.some(function (p) { return p.species === "snake"; }) ? " (the snake plant abstained)." : ".")
      ];
      out = { kind: "minutes", title: "Minutes of the emergency family meeting (" + Math.round(days / 7) + (days >= 14 ? " weeks" : " week") + " away)", from: "", lines: agenda };
    } else {
      var heirs = plants.filter(function (p) { return p !== drama; });
      out = { kind: "will", title: "The last will and testament of " + drama.name, from: drama.name,
        lines: [
          "Being of sound mind and dramatic body, I leave the following:",
          "My pot, to you, wherever you are.",
          heirs.length ? "My sunny spot, to " + heirs[0].name + ", who has been eyeing it." : "My sunny spot, to the dust.",
          heirs.length > 1 ? "Nothing to " + heirs[heirs.length - 1].name + ". They know what they did." : "My fronds, to the wind.",
          "P.S. If you're reading this, you're back. I'm fine. I was always fine. We grew a lot, actually."
        ] };
    }
    out.news = news;
    out.hours = hours;
    return out;
  };

  HH.W = W;
})();
