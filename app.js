


// Navigation between the app's three main screens.
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    const page = document.getElementById(pageId);
    if (page) page.classList.add('active');
    window.scrollTo({top:0, behavior:'smooth'});
}

// Save summary statistics only; never save the original exported chat text.
function saveAnalysisToHistory(data) {
    try {
        const history = JSON.parse(localStorage.getItem('chatcheckHistory') || '[]');
        history.unshift({
            id: Date.now(),
            analysedAt: new Date().toLocaleString(),
            messages: data.messages,
            participants: data.participants,
            topPerson: data.topPerson,
            averageResponse: data.averageResponse === null ? 'Unavailable' : formatDuration(data.averageResponse)
        });
        localStorage.setItem('chatcheckHistory', JSON.stringify(history.slice(0,20)));
    } catch (error) {
        console.warn('ChatCheck could not save local history.', error);
    }
}

function renderHistory() {
    const box = document.getElementById('historyList');
    if (!box) return;
    box.innerHTML = '';
    let history = [];
    try { history = JSON.parse(localStorage.getItem('chatcheckHistory') || '[]'); }
    catch (error) { history = []; }
    if (!history.length) {
        const empty = document.createElement('p');
        empty.className = 'note';
        empty.textContent = 'No saved analyses yet. Analyse a WhatsApp chat to see it here.';
        box.appendChild(empty);
        return;
    }
    history.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'history-item';
        const title = document.createElement('strong');
        title.textContent = entry.analysedAt || 'Previous analysis';
        const detail = document.createElement('p');
        detail.textContent = entry.messages + ' messages · ' + (entry.participants || []).length + ' participants';
        const leader = document.createElement('p');
        leader.textContent = 'Most active: ' + (entry.topPerson || 'Unavailable');
        const response = document.createElement('p');
        response.textContent = 'Average response gap: ' + (entry.averageResponse || 'Unavailable');
        card.append(title, detail, leader, response);
        box.appendChild(card);
    });
}

function clearHistory() {
    if (!confirm('Clear all saved ChatCheck analysis summaries on this device?')) return;
    localStorage.removeItem('chatcheckHistory');
    renderHistory();
}

const fileInput=document.getElementById("chatFile");

fileInput.addEventListener("change",function(event){

const file=event.target.files[0];

if(!file)return;

document.getElementById("error").textContent="";

const reader=new FileReader();

reader.onload=function(e){

try{
analyseChat(e.target.result);
}catch(error){
document.getElementById("error").textContent=
"Something went wrong while reading this chat.";
console.error(error);
}

};

reader.onerror=function(){
document.getElementById("error").textContent=
"Unable to read this file.";
};

reader.readAsText(file,"UTF-8");

});

function parseDate(date,time){

const parts=date.split(/[\/.-]/).map(Number);

if(parts.length!==3)return null;

let [day,month,year]=parts;

// Nigerian WhatsApp exports commonly use DD/MM/YYYY.
if(day<=12 && month<=12){
// Ambiguous dates are interpreted as DD/MM/YYYY.
}

if(year<100)year+=2000;

let hourMatch=time.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);

if(!hourMatch)return null;

let hour=Number(hourMatch[1]);
let minute=Number(hourMatch[2]);
let second=Number(hourMatch[3]||0);
let period=hourMatch[4]?.toUpperCase();

if(period==="PM" && hour!==12)hour+=12;
if(period==="AM" && hour===12)hour=0;

const result=new Date(year,month-1,day,hour,minute,second);

if(
result.getFullYear()!==year ||
result.getMonth()!==month-1 ||
result.getDate()!==day
)return null;

return result;

}

function formatDuration(milliseconds){

const minutes=Math.floor(milliseconds/60000);

if(minutes<1)return "Under 1 min";

if(minutes<60)return minutes+" min";

const hours=Math.floor(minutes/60);

if(hours<24){
return hours+"h "+(minutes%60)+"m";
}

const days=Math.floor(hours/24);

return days+"d "+(hours%24)+"h";

}

let chatCheckData = null;

function analyseChat(text){

const lines=text.split(/\r?\n/);
const messages=[];

const patterns=[
/^?(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)?\s*[-–]\s*(.+?):\s*([\s\S]*)$/i,

/^(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)\s*[-–]\s*(.+?):\s*([\s\S]*)$/i
];

let current=null;

for(const line of lines){

let match=null;

for(const pattern of patterns){
match=line.match(pattern);
if(match)break;
}

if(match){

if(current)messages.push(current);

current={
date:match[1],
time:match[2],
sender:match[3].trim(),
message:match[4].trim()
};

}else if(current){

current.message+="\n"+line;

}

}

if(current)messages.push(current);

if(messages.length===0){

document.getElementById("error").textContent=
"No readable messages found. Try another WhatsApp export.";

return;

}

const stats={};
let totalWords=0;

messages.forEach(msg=>{

stats[msg.sender]=(stats[msg.sender]||0)+1;

const words=msg.message.trim().match(/\S+/g);

if(words)totalWords+=words.length;

});

const sorted=Object.keys(stats).sort(
(a,b)=>stats[b]-stats[a]
);

const topPerson=sorted[0];

let responseTimes=[];

const individualReplies={};

for(let i=1;i<messages.length;i++){

const previous=messages[i-1];
const current=messages[i];

if(previous.sender===current.sender)continue;

const previousDate=parseDate(previous.date,previous.time);
const currentDate=parseDate(current.date,current.time);

if(!previousDate||!currentDate)continue;

const difference=currentDate-previousDate;

if(difference<0||difference>86400000)continue;

responseTimes.push(difference);

individualReplies[current.sender]=
individualReplies[current.sender]||[];

individualReplies[current.sender].push(difference);

}

const average=responseTimes.length?
responseTimes.reduce((a,b)=>a+b,0)/responseTimes.length:null;

const fastest=responseTimes.length?
Math.min(...responseTimes):null;

document.getElementById("totalMessages").textContent=
messages.length.toLocaleString();

document.getElementById("participants").textContent=
sorted.length;

document.getElementById("totalWords").textContent=
totalWords.toLocaleString();

document.getElementById("mostActive").textContent=topPerson;

document.getElementById("replyCount").textContent=
responseTimes.length;

document.getElementById("averageResponse").textContent=
average===null?"Unavailable":formatDuration(average);

document.getElementById("fastestResponse").textContent=
fastest===null?"Unavailable":formatDuration(fastest);

const container=document.getElementById("participantStats");

container.innerHTML="";

sorted.forEach(person=>{

const percentage=stats[person]/messages.length*100;

const div=document.createElement("div");
div.className="person";

const name=document.createElement("div");
name.className="person-name";

const label=document.createElement("span");
label.textContent=person;

const count=document.createElement("strong");
count.textContent=stats[person]+" ("+percentage.toFixed(1)+"%)";

name.append(label,count);

const bar=document.createElement("div");
bar.className="bar";

const fill=document.createElement("div");
fill.className="fill";
fill.style.width=percentage+"%";

bar.append(fill);
div.append(name,bar);

if(individualReplies[person]?.length){

const times=individualReplies[person];

const avg=times.reduce((a,b)=>a+b,0)/times.length;

const reply=document.createElement("p");

reply.className="note";

reply.textContent="Average reply time: "+formatDuration(avg);

div.append(reply);

}

container.append(div);

});

// RELATIONSHIP INSIGHTS ENGINE

const insights = {};

sorted.forEach(person => {
    insights[person] = {
        questions: 0,
        affection: 0,
        compliments: 0,
        emojis: 0,
        starters: 0,
        enders: 0
    };
});

// Analyse individual messages

messages.forEach(msg => {

    const person = msg.sender;
    const content = msg.message.toLowerCase();

    // Questions
    if (/[?؟]/.test(msg.message)) {
        insights[person].questions++;
    }

    // Affectionate expressions
    const affectionWords = [
        "love you",
        "i love",
        "miss you",
        "miss u",
        "darling",
        "dear",
        "sweetheart",
        "my love",
        "baby",
        "babe",
        "honey"
    ];

    affectionWords.forEach(word => {
        const regex = new RegExp(
            "\\b" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b",
            "g"
        );

        const matches = content.match(regex);

        if (matches) {
            insights[person].affection += matches.length;
        }
    });

    // Compliments
    const complimentWords = [
        "beautiful",
        "handsome",
        "amazing",
        "gorgeous",
        "wonderful",
        "brilliant",
        "cute",
        "lovely",
        "proud of you"
    ];

    complimentWords.forEach(word => {

        if (content.includes(word)) {
            insights[person].compliments++;
        }

    });

    // Emoji count
    const emojiMatches = msg.message.match(/\p{Extended_Pictographic}/gu);

    if (emojiMatches) {
        insights[person].emojis += emojiMatches.length;
    }

});

// Conversation sessions
// A new session begins after 6 hours of inactivity.

const sessions = [];

let session = [];

for (let i = 0; i < messages.length; i++) {

    const current = messages[i];

    const currentDate = parseDate(
        current.date,
        current.time
    );

    const previous = messages[i - 1];

    const previousDate = previous ?
        parseDate(previous.date, previous.time) : null;

    const gap = currentDate && previousDate ?
        currentDate - previousDate : 0;

    if (session.length && gap > 6 * 60 * 60 * 1000) {

        sessions.push(session);
        session = [];

    }

    session.push(current);

}

if (session.length) {
    sessions.push(session);
}

// Identify conversation starters and enders

sessions.forEach(chatSession => {

    const first = chatSession[0];
    const last = chatSession[chatSession.length - 1];

    insights[first.sender].starters++;
    insights[last.sender].enders++;

});

// Communication balance

const relationshipContainer = document.getElementById(
    "relationshipStats"
);

relationshipContainer.innerHTML = "";

sorted.forEach(person => {

    const data = insights[person];

    const percentage = (
        stats[person] / messages.length
    ) * 100;

    const div = document.createElement("div");

    div.style.marginTop = "18px";

    const title = document.createElement("h3");
    title.textContent = person;

    const details = document.createElement("p");

    details.style.marginTop = "10px";
    details.style.lineHeight = "1.9";
    details.style.fontSize = "14px";

    details.textContent =
        "❤️ Affectionate expressions: " + data.affection +
        "\n💬 Questions: " + data.questions +
        "\n💝 Compliments: " + data.compliments +
        "\n😊 Emojis: " + data.emojis +
        "\n🟣 Conversation starts: " + data.starters +
        "\n🏁 Conversation ends: " + data.enders +
        "\n📊 Message contribution: " + percentage.toFixed(1) + "%";

    details.style.whiteSpace = "pre-line";

    div.append(title, details);

relationshipContainer.appendChild(div);

});
// ADVANCED CHAT STATISTICS ENGINE

const advancedWordCounts = {};
const advancedEmojiCounts = {};
const advancedHourCounts = {};
const advancedDayCounts = {};
const advancedMonthCounts = {};

let advancedTotalCharacters = 0;
let advancedLongestMessage = 0;
let advancedLongestSender = "";
let advancedTotalMessages = messages.length;

const advancedStopWords = new Set([
"the","a","an","is","are","was","were",
"to","of","in","on","at","and","or",
"but","i","you","he","she","it","we",
"they","me","my","your","our","this",
"that","for","with","so","do","did",
"be","am","have","has","had","just",
"what","how","when","where","who",
"as","if","not","no","yes","ok","okay"
]);

messages.forEach(msg => {

    const advancedText = msg.message.toLowerCase();

    // WORD ANALYSIS
    const advancedWords = advancedText.match(/\b[a-z']+\b/g) || [];

    advancedWords.forEach(word => {

        if (!advancedStopWords.has(word) && word.length > 2) {
            advancedWordCounts[word] =
            (advancedWordCounts[word] || 0) + 1;
        }

    });

    // EMOJI ANALYSIS
    const advancedEmojis =
    msg.message.match(/\p{Extended_Pictographic}/gu) || [];

    advancedEmojis.forEach(emoji => {

        advancedEmojiCounts[emoji] =
        (advancedEmojiCounts[emoji] || 0) + 1;

    });

    // MESSAGE LENGTH
    const advancedLength = advancedWords.length;

    advancedTotalCharacters += msg.message.length;

    if (advancedLength > advancedLongestMessage) {
        advancedLongestMessage = advancedLength;
        advancedLongestSender = msg.sender;
    }

    // TIME ANALYSIS
    const advancedDate = parseDate(msg.date, msg.time);

    if (advancedDate) {

        const hour = advancedDate.getHours();

        advancedHourCounts[hour] =
        (advancedHourCounts[hour] || 0) + 1;

        const day = advancedDate.toLocaleDateString(
            "en-US",
            {weekday:"long"}
        );

        advancedDayCounts[day] =
        (advancedDayCounts[day] || 0) + 1;

        const month = advancedDate.toLocaleDateString(
            "en-US",
            {month:"long", year:"numeric"}
        );

        advancedMonthCounts[month] =
        (advancedMonthCounts[month] || 0) + 1;

    }

});

// SORT RESULTS

function advancedTopEntries(data, limit) {

    return Object.entries(data)
        .sort((a,b) => b[1] - a[1])
        .slice(0,limit);

}

const advancedTopWords =
advancedTopEntries(advancedWordCounts,5);

const advancedTopEmojis =
advancedTopEntries(advancedEmojiCounts,5);

const advancedTopHours =
advancedTopEntries(advancedHourCounts,1);

const advancedTopDays =
advancedTopEntries(advancedDayCounts,1);

const advancedTopMonths =
advancedTopEntries(advancedMonthCounts,1);

// DISPLAY RESULTS

const advancedBox =
document.getElementById("advancedStats");

advancedBox.innerHTML = "";

function advancedAddStat(title, value) {

    const item = document.createElement("div");

    item.style.padding = "12px";
    item.style.marginTop = "10px";
    item.style.background = "#F2EEFF";
    item.style.borderRadius = "12px";

    const heading = document.createElement("strong");
    heading.textContent = title;

    const result = document.createElement("p");
    result.textContent = value;
    result.style.marginTop = "7px";

    item.append(heading,result);
    advancedBox.appendChild(item);

}

// TOP WORDS

advancedAddStat(
    "📝 Most Used Words",
    advancedTopWords.length
    ? advancedTopWords.map(x => x[0] + " (" + x[1] + ")").join(", ")
    : "No words found."
);

// TOP EMOJIS

advancedAddStat(
    "😂 Most Used Emojis",
    advancedTopEmojis.length
    ? advancedTopEmojis.map(x => x[0] + " (" + x[1] + ")").join(" ")
    : "No emojis found."
);

// ACTIVE HOUR

advancedAddStat(
    "🕒 Most Active Hour",
    advancedTopHours.length
    ? advancedTopHours[0][0] + ":00 – " +
      advancedTopHours[0][1] + " messages"
    : "Unavailable"
);

// ACTIVE DAY

advancedAddStat(
    "📅 Most Active Day",
    advancedTopDays.length
    ? advancedTopDays[0][0] + " (" +
      advancedTopDays[0][1] + " messages)"
    : "Unavailable"
);

// ACTIVE MONTH

advancedAddStat(
    "📆 Most Active Month",
    advancedTopMonths.length
    ? advancedTopMonths[0][0] + " (" +
      advancedTopMonths[0][1] + " messages)"
    : "Unavailable"
);

// AVERAGE MESSAGE LENGTH

advancedAddStat(
    "💬 Average Message Length",
    advancedTotalMessages
    ? (advancedTotalCharacters / advancedTotalMessages).toFixed(1) +
      " characters per message"
    : "Unavailable"
);

// LONGEST MESSAGE

advancedAddStat(
    "🏆 Longest Message",
    advancedLongestSender
    ? advancedLongestSender + " (" +
      advancedLongestMessage + " words)"
    : "Unavailable"
);
  // CONVERSATION INTELLIGENCE
  const effortPatterns = {};
  sorted.forEach(person => {
      effortPatterns[person] = {
          questions: insights[person].questions,
          starters: insights[person].starters,
          messages: stats[person],
          unanswered: 0,
          questionReplies: 0,
          activeDates: new Set(),
          firstHalfMessages: 0,
          secondHalfMessages: 0
      };
  });

  // A question is counted as "followed by another participant" only when
  // the very next message is from someone else within six hours.
  // This is a rough sequence indicator, not proof that the question was answered.
  for (let i = 0; i < messages.length; i++) {
      if (!/[?؟]/.test(messages[i].message)) continue;
      const next = messages[i + 1];
      if (!next) {
          effortPatterns[messages[i].sender].unanswered++;
          continue;
      }
      const firstDate = parseDate(messages[i].date, messages[i].time);
      const nextDate = parseDate(next.date, next.time);
      const gap = firstDate && nextDate ? nextDate - firstDate : null;
      if (next.sender !== messages[i].sender && gap !== null && gap >= 0 && gap <= 6 * 60 * 60 * 1000) {
          effortPatterns[messages[i].sender].questionReplies++;
      } else {
          effortPatterns[messages[i].sender].unanswered++;
      }
  }

  const datedActivity = messages.map(msg => ({
      date: parseDate(msg.date, msg.time),
      length: msg.message.length,
      sender: msg.sender
  })).filter(item => item.date).sort((a, b) => a.date - b.date);

  const activeDateKeys = new Set(datedActivity.map(item =>
      item.date.getFullYear() + "-" + item.date.getMonth() + "-" + item.date.getDate()
  ));
  const totalActiveDates = activeDateKeys.size;
  if (datedActivity.length) {
      const splitTime = (datedActivity[0].date.getTime() + datedActivity[datedActivity.length - 1].date.getTime()) / 2;
      datedActivity.forEach(item => {
          const pattern = effortPatterns[item.sender];
          const dayKey = item.date.getFullYear() + "-" + item.date.getMonth() + "-" + item.date.getDate();
          pattern.activeDates.add(dayKey);
          if (item.date.getTime() <= splitTime) pattern.firstHalfMessages++;
          else pattern.secondHalfMessages++;
      });
  }

  const totalQuestions = sorted.reduce((sum, person) => sum + effortPatterns[person].questions, 0);
  sorted.forEach(person => {
      const item = effortPatterns[person];
      const messageShare = messages.length ? item.messages / messages.length : 0;
      const questionShare = totalQuestions ? item.questions / totalQuestions : messageShare;
      item.initiativeScore = sessions.length ? Math.round(item.starters / sessions.length * 100) : 0;
      item.engagementScore = Math.round((messageShare * 0.7 + questionShare * 0.3) * 100);
      item.consistencyScore = totalActiveDates ? Math.round(item.activeDates.size / totalActiveDates * 100) : 0;
      if (item.firstHalfMessages === 0 && item.secondHalfMessages === 0) {
          item.change = "No readable dates for comparison.";
      } else if (item.firstHalfMessages === 0) {
          item.change = "Activity appeared only in the later half.";
      } else {
          const change = ((item.secondHalfMessages - item.firstHalfMessages) / item.firstHalfMessages) * 100;
          item.change = change > 10
              ? Math.round(change) + "% more messages in the later half"
              : change < -10
                  ? Math.round(Math.abs(change)) + "% fewer messages in the later half"
                  : "Message volume stayed broadly similar across both halves";
      }
  });

  let activityTrend = "Not enough readable dates to compare activity.";
  if (datedActivity.length >= 4) {
      const firstDate = datedActivity[0].date;
      const lastDate = datedActivity[datedActivity.length - 1].date;
      const midpoint = new Date((firstDate.getTime() + lastDate.getTime()) / 2);
      const firstPeriod = datedActivity.filter(item => item.date <= midpoint).length;
      const secondPeriod = datedActivity.length - firstPeriod;
      if (firstPeriod && secondPeriod) {
          const change = ((secondPeriod - firstPeriod) / firstPeriod) * 100;
          activityTrend = change > 5
              ? "More messages appeared in the later half (" + Math.round(change) + "% higher)."
              : change < -5
                  ? "Fewer messages appeared in the later half (" + Math.round(Math.abs(change)) + "% lower)."
                  : "Message volume was broadly similar across both halves.";
      }
  }

  let lengthTrend = "Not enough messages to compare message length.";
  if (messages.length >= 4) {
      const split = Math.floor(messages.length / 2);
      const firstHalf = messages.slice(0, split);
      const secondHalf = messages.slice(split);
      const meanLength = group => group.reduce((sum, msg) => sum + msg.message.length, 0) / group.length;
      const firstMean = meanLength(firstHalf);
      const secondMean = meanLength(secondHalf);
      lengthTrend = secondMean > firstMean * 1.1
          ? "Messages were longer on average in the later half (" + secondMean.toFixed(1) + " vs " + firstMean.toFixed(1) + " characters)."
          : secondMean < firstMean * 0.9
              ? "Messages were shorter on average in the later half (" + secondMean.toFixed(1) + " vs " + firstMean.toFixed(1) + " characters)."
              : "Average message length stayed fairly similar (" + firstMean.toFixed(1) + " vs " + secondMean.toFixed(1) + " characters).";
  }

  const intelligenceBox = document.getElementById("conversationIntelligence");
  intelligenceBox.innerHTML = "";
  sorted.forEach(person => {
      const data = effortPatterns[person];
      const item = document.createElement("div");
      item.style.padding = "12px";
      item.style.marginTop = "10px";
      item.style.background = "#F2EEFF";
      item.style.borderRadius = "12px";
      const heading = document.createElement("strong");
      heading.textContent = person;
      const detail = document.createElement("p");
      detail.style.whiteSpace = "pre-line";
      detail.style.lineHeight = "1.8";
      detail.style.fontSize = "14px";
      detail.style.marginTop = "7px";
      detail.textContent =
          "Messages: " + data.messages +
          "\nQuestions asked: " + data.questions +
          "\nConversation starts: " + data.starters +
          "\nInitiative share: " + data.initiativeScore + "/100" +
          "\nEngagement indicator: " + data.engagementScore + "/100" +
          "\nConsistency indicator: " + data.consistencyScore + "/100" +
          "\nPersonal activity change: " + data.change +
          "\nQuestions followed by another participant's next message: " + data.questionReplies +
          "\nQuestions not followed by another participant's next message: " + data.unanswered;
      item.append(heading, detail);
      intelligenceBox.appendChild(item);
  });
  const trends = document.createElement("div");
  trends.style.marginTop = "14px";
  trends.style.lineHeight = "1.7";
  trends.textContent = "📈 Activity: " + activityTrend + "\n💬 Message length: " + lengthTrend;
  trends.style.whiteSpace = "pre-line";
  intelligenceBox.appendChild(trends);

  // Make the completed analysis available to the free ChatCheck assistant.
  const individualReplyAverages = Object.keys(individualReplies).map(person => {
      const times = individualReplies[person];
      return {
          person,
          average: times.reduce((sum, value) => sum + value, 0) / times.length
      };
  });

  chatCheckData = {
      messages: messages.length,
      participants: sorted.slice(),
      stats: {...stats},
      totalWords,
      topPerson,
      averageResponse: average,
      fastestResponse: fastest,
      replyCount: responseTimes.length,
      individualReplyAverages,
      insights: JSON.parse(JSON.stringify(insights)),
      effortPatterns: Object.fromEntries(sorted.map(person => [person, {
          messages: effortPatterns[person].messages,
          questions: effortPatterns[person].questions,
          starters: effortPatterns[person].starters,
          unanswered: effortPatterns[person].unanswered,
          questionReplies: effortPatterns[person].questionReplies,
          initiativeScore: effortPatterns[person].initiativeScore,
          engagementScore: effortPatterns[person].engagementScore,
          consistencyScore: effortPatterns[person].consistencyScore,
          change: effortPatterns[person].change
      }])),
      activityTrend,
      lengthTrend,
      sessions: sessions.length,
      topWords: advancedTopWords.slice(),
      topEmojis: advancedTopEmojis.slice(),
      topHours: advancedTopHours.slice(),
      topDays: advancedTopDays.slice(),
      topMonths: advancedTopMonths.slice(),
      averageCharacters: advancedTotalMessages
          ? advancedTotalCharacters / advancedTotalMessages : 0,
      longestSender: advancedLongestSender,
      longestWords: advancedLongestMessage
  };

  saveAnalysisToHistory(chatCheckData);

  const summaryBox = document.getElementById("aiSummary");
  summaryBox.textContent =
      "Chat loaded! I found " + messages.length.toLocaleString() +
      " messages across " + sorted.length + " participants. " +
      topPerson + " sent the most messages. Ask me about message activity, " +
      "reply times, conversation patterns, words, or emojis. " +
      "These are statistics—not proof of anyone's feelings.";

  let verdict="Your conversation contains "+
messages.length+" messages between "+
sorted.length+" participants. ";

verdict+=topPerson+" sent the highest number of messages. ";

if(average!==null){
verdict+="The average measured response gap was "+
formatDuration(average)+".";
}else{
verdict+="There were not enough readable timestamps to calculate response times.";
}

document.getElementById("verdict").textContent=verdict;

document.getElementById("results").style.display="block";

document.getElementById("results").scrollIntoView({
behavior:"smooth"
});


}

// Free, local assistant: answers questions using statistics already calculated above.
function askChatCheck() {
    const questionBox = document.getElementById("aiQuestion");
    const answerBox = document.getElementById("aiAnswer");
    const question = questionBox.value.trim().toLowerCase();

    if (!chatCheckData) {
        answerBox.textContent = "Upload a WhatsApp chat first so I have statistics to work with.";
        return;
    }

    if (!question) {
        answerBox.textContent = "Type a question first.";
        return;
    }

    const d = chatCheckData;
    const people = d.participants;
    const insightFor = key => people.map(person => ({
        person,
        value: d.insights[person][key] || 0
    })).sort((a, b) => b.value - a.value);

    const topBy = key => {
        const ranked = insightFor(key);
        if (!ranked.length || ranked[0].value === 0) {
            return "I couldn't detect any of those patterns in the messages.";
        }
        const leaders = ranked.filter(item => item.value === ranked[0].value);
        return leaders.map(item => item.person).join(" and ") +
            " had the highest detected count (" + ranked[0].value + ").";
    };

    let answer = "";

    if (/(who|which).*(most active|sent.*most|text.*most|message.*most)|most active|highest number of messages/.test(question)) {
        answer = d.topPerson + " sent the most messages: " +
            d.stats[d.topPerson].toLocaleString() + " out of " +
            d.messages.toLocaleString() + ".";
    } else if (/how many.*(message|text)|total messages|message count/.test(question)) {
        answer = "There are " + d.messages.toLocaleString() +
            " messages from " + people.length + " participants.";
    } else if (/who|which|participant/.test(question) && /(in the chat|participants|involved)/.test(question)) {
        answer = "The participants are: " + people.join(", ") + ".";
    } else if (/how many.*words|total words|word count/.test(question)) {
        answer = "I counted approximately " + d.totalWords.toLocaleString() + " words.";
    } else if (/reply|response time|respond|responds|faster/.test(question)) {
        if (/who|which|person/.test(question) && d.individualReplyAverages.length) {
            const ranked = d.individualReplyAverages.slice().sort((a, b) => a.average - b.average);
            answer = ranked[0].person + " had the shortest average measured reply gap (" +
                formatDuration(ranked[0].average) + ") among the participants with measurable replies. " +
                "This does not mean they are always available or more interested.";
        } else if (d.averageResponse === null) {
            answer = "I couldn't calculate reply times from the readable timestamps.";
        } else {
            answer = "The average measured gap between consecutive messages from different people was " +
                formatDuration(d.averageResponse) + ". I analysed " + d.replyCount +
                " reply gaps of up to 24 hours.";
        }
    } else if (/starter|starts conversation|start.*conversation|initiat/.test(question)) {
        answer = topBy("starters") + " A session is counted after a gap of at least six hours.";
    } else if (/ender|ends conversation|end.*conversation/.test(question)) {
        answer = topBy("enders") + " A session is counted after a gap of at least six hours.";
    } else if (/who loves|who is more interested|who cares more|who likes.*more|are they in love|does .* love/.test(question)) {
        answer = "ChatCheck can't determine who loves, cares, or feels more. It can only report observable patterns such as message counts, reply gaps, and selected affectionate words.";
    } else if (/affection|affectionate|love|miss you|sweetheart|darling/.test(question)) {
        answer = topBy("affection") +
            " This is a keyword count, not a measure of love or someone's actual feelings.";
    } else if (/compliment|compliments/.test(question)) {
        answer = topBy("compliments") +
            " The counter looks for a limited list of compliment words and phrases.";
    } else if (/question|questions/.test(question)) {
        answer = topBy("questions") + " This counts messages containing a question mark.";
    } else if (/emoji|emojis/.test(question)) {
        answer = d.topEmojis.length
            ? "The most-used emojis are " + d.topEmojis.map(item => item[0] + " (" + item[1] + ")").join(", ") + "."
            : "I couldn't detect any emojis in the chat.";
    } else if (/most used words|top words|common words|frequent words/.test(question)) {
        answer = d.topWords.length
            ? "The most-used words (after excluding common words) are " +
                d.topWords.map(item => item[0] + " (" + item[1] + ")").join(", ") + "."
            : "I couldn't identify frequently used words.";
    } else if (/hour|time of day|active time/.test(question)) {
        answer = d.topHours.length
            ? "The busiest hour was " + d.topHours[0][0] + ":00, with " + d.topHours[0][1] + " messages."
            : "I couldn't determine the busiest hour from the timestamps.";
    } else if (/day of the week|which day|most active day|busiest day/.test(question)) {
        answer = d.topDays.length
            ? "The busiest day was " + d.topDays[0][0] + ", with " + d.topDays[0][1] + " messages."
            : "I couldn't determine the busiest day.";
    } else if (/month|most active month|busiest month/.test(question)) {
        answer = d.topMonths.length
            ? "The busiest month was " + d.topMonths[0][0] + ", with " + d.topMonths[0][1] + " messages."
            : "I couldn't determine the busiest month.";
    } else if (/longest message/.test(question)) {
        answer = d.longestSender
            ? d.longestSender + " sent the longest message, containing " + d.longestWords + " words."
            : "I couldn't determine the longest message.";
    } else if (/average.*(length|characters)|characters per message/.test(question)) {
        answer = "The average message length was " + d.averageCharacters.toFixed(1) + " characters.";
    } else if (/unanswered|ignored question|questions.*(reply|answer)|answer.*question/.test(question)) {
        const totals = people.reduce((sum, person) => sum + d.effortPatterns[person].unanswered, 0);
        answer = "I found " + totals + " questions that were not followed by another participant's next message within six hours. This does not prove they were ignored or left unanswered.";
    } else if (/effort|keeps.*conversation|keeping.*conversation|conversation.*alive/.test(question)) {
        answer = people.map(person => {
            const item = d.effortPatterns[person];
            return person + ": " + item.questions + " questions, " + item.starters +
                " session starts, and " + item.messages + " messages";
        }).join("; ") + ". These are activity indicators, not a score of someone's intentions.";
    } else if (/activity.*(trend|change)|more active|less active|communication.*(increase|decrease)/.test(question)) {
        answer = d.activityTrend;
    } else if (/message.*(shorter|longer|length trend)|getting.*(shorter|longer)/.test(question)) {
        answer = d.lengthTrend;
    } else if (/summary|overall|tell me about this chat|analyse this chat|analyze this chat/.test(question)) {
        answer = "This chat contains " + d.messages.toLocaleString() + " messages across " +
            people.length + " participants. " + d.topPerson + " sent the most messages. " +
            "There were " + d.sessions + " conversation sessions using a six-hour inactivity gap. " +
            "Remember, these statistics describe message patterns, not the quality of a relationship.";
    } else {
        answer = "I can answer questions about total messages, participants, most active person, reply times, conversation starters and enders, detected affectionate phrases, compliments, questions, emojis, common words, active times, and message length. Try asking about one of those.";
    }

    answerBox.textContent = answer;
}



if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(err => console.warn('Offline support unavailable:', err)));
}
