// Within each group the four voices are kind, joking, worried and annoyed.
export const lines = {
  bump: [
    ["Saramilla, I'm fine.", "You okay, chetta?", "Easy, there's space here.", "No trouble, go on."],
    ["Aiyo, dance practice?", "Ticket please, you landed on my foot!", "Next time ring the bell.", "Lucky I skipped breakfast!"],
    ["Ayyo, my toes!", "Did you slip?", "Careful, the kerb!", "Nearly fell there!"],
    ["Watch your step!", "Entha, no room?", "Mind my foot, please.", "Oho, straight into me!"]
  ],
  block: [
    ["Let me squeeze past?", "Just a little space, please.", "Going this way too?", "I'll go round, okay?"],
    ["New bus stop here?", "Do I need a pass?", "Traffic jam on foot also?", "Red light for me, alle?"],
    ["Is the way closed?", "Can I get through safely?", "Bus is coming, let me past!", "I'll miss my bus!"],
    ["Chetta, move a bit.", "I need to get by!", "Keep the path clear.", "Side please, I'm late!"]
  ],
  horn: [
    ["Heard you, go ahead.", "Okay, I see you.", "I'll keep left.", "One second, please."],
    ["Nice tune, one more?", "Wedding band coming?", "Pappadam seller, aano?", "Horn works. Brakes also?"],
    ["Ayyo, what happened?", "You gave me a fright!", "Is someone in the way?", "Where's the fire?"],
    ["Enough with that horn!", "I can hear you from town!", "One beep is enough.", "A little quiet, please!"]
  ],
  close: [
    ["Slowly, moné.", "Take the bend easy.", "Leave some room, okay?", "Go safe, friend."],
    ["Race starts tomorrow!", "Free lift, is it?", "Nearly took me along!", "Flying low today?"],
    ["Ayyo, too close!", "Careful at the crossing!", "Brake, brake!", "What if I stepped out?"],
    ["Give us some space!", "Road is over there!", "Slow down here!", "Mind the people walking!"]
  ],
  talk: [
    ["Namaskaram! All well?", "Hello, need a hand?", "How's your Sunday?", "Good to see you!", "Come, tell me.", "Taking a break?"],
    ["Ah, the busy one!", "Sunday and still running?", "Any local news for me?", "Lost again, alle?", "Are we neighbours now?", "Who sent you this way?"],
    ["Everything okay?", "Looking for someone?", "Did you miss a bus?", "Need directions?", "You look in a hurry.", "Is something wrong?"],
    ["Yes? I'm a bit busy.", "Make it quick, please.", "What is it now?", "Only a minute, okay?", "I've got to go soon.", "Para, what is it?"]
  ],
  tea: [
    ["Chaya? Try the stall.", "Ask for less sugar.", "Have a pazhampori too.", "Hot tea, best on a wet day.", "One glass is never enough.", "Try a lime tea."],
    ["Only if you're paying!", "Tea first, plans later!", "Two teas and one big story.", "Leave a vada for me!", "My cup has a leak, always empty.", "That's my Sunday plan too!"],
    ["Careful, the glass gets hot.", "Watch the road on the way.", "Don't rush with hot tea.", "Mind the step at the stall.", "Better stand in the shade.", "Hope there's some left."],
    ["No time for tea now.", "Just ask at the stall.", "I'm already late.", "Tea can wait.", "Go on, I'll come later.", "I've had mine, thanks."]
  ],
  bye: [
    ["Pinne kaanam!", "Have a good day.", "Take care, ketto.", "See you around.", "Enjoy the evening.", "Come by again."],
    ["Leaving before the bill?", "Next time bring snacks!", "Bye, Sunday hero!", "Save me a seat!", "That was a short meeting!", "Off to the moon again?"],
    ["Look both ways.", "Don't miss your stop.", "Stay clear of the buses.", "Take your time crossing.", "Keep an eye on the sky.", "Get home safe."],
    ["Right, off I go.", "Okay, let me pass.", "Fine, see you.", "Good, back to work.", "That's all? Okay.", "Anyway, I'm off."]
  ],
  laugh: [["Aha, kabaddi!", "Is this your warm-up?", "Nice try, coach!", "Playing tag now?", "Did I win?", "My turn to serve?", "Aiyo, what a game!", "Sunday wrestling club?", "Almost got me!", "I know that dance.", "You'll spill the tea!", "No points for that!"]],
  shove: [["Eda, steady!", "Hands to yourself!", "What was that for?", "Aiyo, enough!", "Give it a rest!", "Hey, stop that!", "Easy there!", "One at a time!", "Don't start!", "Go play somewhere else!", "That's quite enough.", "No pushing, please!"]],
  hold: [["Enough, both of you!", "Break it up!", "Easy, easy!", "Leave it, chetta.", "That's it, game over!", "Police are watching!", "Come on, shake hands.", "Take a breath!", "Potte, leave it.", "Let's all calm down.", "That's the whistle!", "Time out!"]],
  take: [["Hey, that's my ride!", "Where are you going?", "At least take me too!", "Stop, my lunch is inside!", "Oi, come back!", "Meter's still running!", "That's my seat!", "Wait, I was driving!", "My keys, chetta!", "Aiyo, my vehicle!", "I only stopped a second!", "Bring it back!"]],
  give: [["Thanks, I'll drive now.", "Phew, all in one piece.", "Next time ask, okay?", "My turn at last!", "Good, the lunch is safe.", "Ah, back to work.", "Got it, thanks.", "You owe me a tea.", "Free trial over!", "Let me get in.", "At last, my keys!", "Off I go then."]],
  // Fighting back. `dare` before the first blow, `chase` while running after the player, `flee` while running away, `call` to others.
  dare: [["Come, try that again!"]], hit: [["Take that!"]], hurt: [["Ayyo!"]], chase: [["Stop there, you!"]], flee: [["Leave me alone!"]],
  call: [["Everybody, come here!"]], won: [["That's enough for you."]], calm: [["Leave it, go home."]],
  // Something white falls from the big tree on the player's head: those who see it.
  poop: [["Good luck, that is!"]],
  // Milma, the blue shop.
  milma: [["Tea or a smoke?"]], cash: [["No GPay here, cash only."]], smoke: [["Sit, sit."]]
}
export type Topic = keyof typeof lines
export type Mood = 'kind'|'joking'|'worried'|'annoyed'
const moods: Mood[] = ['kind','joking','worried','annoyed']

export function dialogue(random = Math.random) {
  const last = new Map<string,number>()
  return (topic:Topic, mood:Mood, now:number) => {
    const groups = lines[topic]
    // Keep the meaning even if another speaker used every line in this voice.
    for(let i=0;i<groups.length;i++){
      const voice=(moods.indexOf(mood)+i)%groups.length
      const options=groups[voice], start=Math.floor(random()*options.length)
      for(let j=0;j<options.length;j++){
        const text=options[(start+j)%options.length]
        if(now-(last.get(text)??-Infinity)<60) continue
        last.set(text,now)
        return {text,mood:groups.length===1?mood:moods[voice]}
      }
    }
    return null // Exhausted by repeated input. Never echo a line.
  }
}
