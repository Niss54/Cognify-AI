const Motion = (() => {
  function position(t, swap) {
    if (!Number.isFinite(t) || t < 0 || t > 24) throw Error('Choose a time from 0 to 24');
    return [(swap ? 0 : 12) + t * 2, (swap ? 12 : 0) + t];
  }
  function report({first, rule, second, tank, rates}) {
    if (![first,second,tank].every(x=>['A','B','tie'].includes(x)) ||
      !['height','slope','unsure'].includes(rule) || !Array.isArray(rates) || rates.length!==2 ||
      ![rates[0],rates[1]].every(x=>Number.isFinite(x)&&x>=0&&x<=999)) throw Error('Incomplete responses');
    const repeated = first==='A' && second==='B' && rule==='height';
    const evidence = repeated ? 'The answers followed the higher line' :
      rule==='unsure' ? 'Ask how the choices were made' :
      first!=='A' ? 'Check the first comparison' :
      second==='A' && rule==='slope' ? 'Both choices fit the slope rule' :
      second==='A' ? 'The prediction moved away from height' : 'The rule and prediction disagree';
    const verified = rates[0]===(16-4)/4 && rates[1]===(24-20)/4;
    const goal = tank!=='A' ? 'compare' : !verified ? 'units' : 'delayed';
    return {first,rule,second,tank,rates,verified,repeated,evidence,goal};
  }
  return {position,report};
})();
if(typeof module!=='undefined')module.exports=Motion;
