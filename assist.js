
// Optional in-browser classifier. The distributed app does not initialize it.
const PackAssist = (() => {
  const enabled = false;
  const samples = {
    Essentials:'passport ID card cards cash wallet visa tickets boarding pass keys permit insurance documents booking reservation money',
    Clothing:'shirt shirts tshirt trousers socks underwear jacket pants clothes shoes jeans scarf coat gloves hat dress skirt boots swimwear scarf pajamas shorts sweater hoodie sandals',
    Toiletries:'soap toothbrush toothpaste shampoo conditioner deodorant comb makeup cleanser lotion sunscreen razor skincare brush wash wipes',
    Electronics:'laptop camera computer charger chargers battery cable tablet phone powerbank adapter headphones earbuds mouse smartwatch USB memory speakers',
    Extras:'bottle umbrella snacks book pillow bag notebook mask sunglasses towel pen cushion'
  };
  // Multinomial naive Bayes with add-one smoothing and equal class priors.
  const words = text=>text.toLowerCase().match(/[a-z]+/g)||[];
  function train() {
    const vocabulary=new Set();
    const classes=Object.entries(samples).map(([name,text])=>{
      const tokens=words(text),counts=new Map();
      for(const token of tokens) {
        vocabulary.add(token);
        counts.set(token,(counts.get(token)||0)+1);
      }
      return {name,counts,size:tokens.length};
    });
    return (input,groups)=>{
      const features=words(input).filter(w=>vocabulary.has(w));
      if(!features.length)return null;
      const rankings=classes.map(c=>({
        name:c.name,
        score:features.reduce((s,w)=>s+Math.log(((c.counts.get(w)||0)+1)/(c.size+vocabulary.size)),0)
      })).sort((a,b)=>b.score-a.score);
      if(rankings[0].score-rankings[1].score<0.35)return null;
      return groups.find(g=>g.name===rankings[0].name)?.id || null;
    };
  }
  return {enabled,train};
})();
if(typeof module!=='undefined')module.exports=PackAssist;

