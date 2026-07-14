// Converts American odds to the implied win probability for that side.
function impliedProbability(odds) {
  return odds < 0 ? -odds / (-odds + 100) : 100 / (odds + 100);
}

// Converts American odds to profit per $1 staked, before any boost.
function profitMultiplier(odds) {
  return odds < 0 ? 100 / -odds : odds / 100;
}

function calculate(mode, wager, yourOdds, oppOdds, boostValue) {
  const impliedYou = impliedProbability(yourOdds);
  const impliedOpp = impliedProbability(oppOdds);
  const overroundTotal = impliedYou + impliedOpp;
  const overroundPct = (overroundTotal - 1) * 100;

  // Devigging: scale your side's implied probability back down so both sides sum to 100%.
  const trueProb = impliedYou / overroundTotal;

  const normalProfit = wager * profitMultiplier(yourOdds);

  // Two ways to arrive at boosted profit, depending on what the promo actually is:
  // "pct" = a percentage profit boost (multiplies your winnings).
  // "flat" = the sportsbook already told you the new boosted odds (read off the bet slip) —
  //          we just price those odds directly rather than guessing at the boost formula.
  const boostedProfit = mode === 'flat'
    ? wager * profitMultiplier(boostValue)
    : normalProfit * (1 + boostValue / 100);

  const payoutUnboosted = wager + normalProfit;
  const payoutBoosted = wager + boostedProfit;

  const evUnboosted = trueProb * payoutUnboosted - wager;
  const evBoosted = trueProb * payoutBoosted - wager;

  return {
    impliedYou, impliedOpp, overroundPct, trueProb,
    normalProfit, boostedProfit, payoutUnboosted, payoutBoosted,
    evUnboosted, evUnboostedPct: (evUnboosted / wager) * 100,
    evBoosted, evBoostedPct: (evBoosted / wager) * 100,
  };
}

function formatPct(x) { return (x * 100).toFixed(2) + '%'; }
function formatMoney(x) { return x < 0 ? '-$' + Math.abs(x).toFixed(2) : '$' + x.toFixed(2); }

function renderSteps(r, mode, wager, yourOdds, oppOdds, boostValue) {
  const step5 = mode === 'flat'
    ? {
        title: 'Step 5 — Boosted profit (priced from your boosted odds)',
        explain: 'Rather than guessing the sportsbook’s boost formula, this prices your winnings straight from the boosted odds shown on your bet slip.',
        body: `${formatMoney(wager)} at boosted odds of ${boostValue > 0 ? '+' : ''}${boostValue} → boosted profit of ${formatMoney(r.boostedProfit)}`
      }
    : {
        title: 'Step 5 — Boosted profit',
        explain: 'A profit boost multiplies your winnings only — it never boosts your original stake.',
        body: `${formatMoney(r.normalProfit)} × ${(1 + boostValue / 100).toFixed(2)} (the ${boostValue}% boost) = ${formatMoney(r.boostedProfit)}`
      };

  const steps = [
    {
      title: 'Step 1 — Implied probability of each side',
      explain: 'This converts each side’s American odds into the win probability the sportsbook’s price implies.',
      body: `Your side (${yourOdds}): ${formatPct(r.impliedYou)}<br>Opposing side (${oppOdds}): ${formatPct(r.impliedOpp)}`
    },
    {
      title: 'Step 2 — Overround (the vig)',
      explain: 'The two implied probabilities add up to more than 100% — that extra amount is the sportsbook’s built-in edge.',
      body: `${formatPct(r.impliedYou)} + ${formatPct(r.impliedOpp)} = ${(r.overroundPct + 100).toFixed(2)}% → overround = ${r.overroundPct.toFixed(2)}%`
    },
    {
      title: 'Step 3 — Devigged true probability',
      explain: 'This removes the vig by scaling your side’s implied probability back down so both sides sum to exactly 100%.',
      body: `True probability of your side winning ≈ ${formatPct(r.trueProb)}`
    },
    {
      title: 'Step 4 — Normal profit (no boost)',
      explain: 'This is what your side’s odds pay out on your wager before any promo is applied.',
      body: `${formatMoney(wager)} at ${yourOdds} → profit of ${formatMoney(r.normalProfit)}`
    },
    step5,
    {
      title: 'Step 6 — Total payout if you win',
      explain: 'Your stake comes back plus the boosted profit — this is the full amount you’d be paid.',
      body: `${formatMoney(wager)} (stake) + ${formatMoney(r.boostedProfit)} (boosted profit) = ${formatMoney(r.payoutBoosted)}`
    },
    {
      title: 'Step 7 — Expected value',
      explain: 'EV = (true probability × total payout) − your stake. This is your average result if you made this exact bet many times.',
      body: `Without boost: ${formatMoney(r.evUnboosted)} (${r.evUnboostedPct.toFixed(2)}%)<br>With boost: ${formatMoney(r.evBoosted)} (${r.evBoostedPct.toFixed(2)}%)`
    }
  ];

  const isPositive = r.evBoosted > 0.005;
  const isNegative = r.evBoosted < -0.005;
  const verdict = isPositive ? 'POSITIVE EV' : (isNegative ? 'NEGATIVE EV' : 'BREAKEVEN');
  const verdictClass = isPositive ? 'positive' : (isNegative ? 'negative' : 'neutral');

  const resultsEl = document.getElementById('results');
  resultsEl.innerHTML = '';
  resultsEl.classList.remove('hidden');

  const verdictEl = document.createElement('div');
  verdictEl.className = `verdict ${verdictClass}`;
  verdictEl.textContent = `${verdict} — ${formatMoney(r.evBoosted)} expected per ${formatMoney(wager)} bet`;
  resultsEl.appendChild(verdictEl);

  steps.forEach(step => {
    const stepEl = document.createElement('div');
    stepEl.className = 'step';
    stepEl.innerHTML = `<h3>${step.title}</h3><p class="explain">${step.explain}</p><p class="body">${step.body}</p>`;
    resultsEl.appendChild(stepEl);
  });
}

let currentMode = 'pct';

function setMode(mode) {
  currentMode = mode;
  document.getElementById('mode-pct').classList.toggle('active', mode === 'pct');
  document.getElementById('mode-flat').classList.toggle('active', mode === 'flat');
  document.getElementById('pct-group').classList.toggle('hidden', mode === 'flat');
  document.getElementById('flat-group').classList.toggle('hidden', mode === 'pct');
  document.getElementById('mode-hint').textContent = mode === 'flat'
    ? 'For "+100 Odds Boost" style promos — the sportsbook adds points to your odds. Read the resulting boosted odds off your bet slip rather than hand-calculating them; the math gets ambiguous right around even money.'
    : '"30% boost" style promos — your winnings are multiplied by a percentage.';
  document.getElementById('results').classList.add('hidden');
  document.getElementById('error').classList.add('hidden');
}

document.getElementById('mode-pct').addEventListener('click', () => setMode('pct'));
document.getElementById('mode-flat').addEventListener('click', () => setMode('flat'));

document.getElementById('calc-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const errorEl = document.getElementById('error');
  const resultsEl = document.getElementById('results');
  errorEl.classList.add('hidden');

  const wager = parseFloat(document.getElementById('wager').value);
  const yourOdds = parseFloat(document.getElementById('your-odds').value);
  const oppOdds = parseFloat(document.getElementById('opp-odds').value);
  const boostPct = parseFloat(document.getElementById('boost').value);
  const boostedOdds = parseFloat(document.getElementById('boosted-odds').value);
  const boostValue = currentMode === 'flat' ? boostedOdds : boostPct;

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.classList.remove('hidden');
    resultsEl.classList.add('hidden');
  }

  if ([wager, yourOdds, oppOdds, boostValue].some(v => Number.isNaN(v)) || wager <= 0) {
    showError('Please fill in all fields with valid numbers (wager must be greater than 0).');
    return;
  }
  if (yourOdds > -100 && yourOdds < 100) {
    showError('American odds must be -100 or lower, or +100 or higher (e.g. -115 or +150), not between -100 and 100.');
    return;
  }
  if (oppOdds > -100 && oppOdds < 100) {
    showError('The opposing side’s odds must also be -100 or lower, or +100 or higher.');
    return;
  }
  if (currentMode === 'flat' && boostedOdds > -100 && boostedOdds < 100) {
    showError('Boosted odds must be -100 or lower, or +100 or higher, same as any American odds.');
    return;
  }
  if (currentMode === 'pct' && boostPct < 0) {
    showError('Profit boost % must be 0 or greater.');
    return;
  }

  const r = calculate(currentMode, wager, yourOdds, oppOdds, boostValue);
  renderSteps(r, currentMode, wager, yourOdds, oppOdds, boostValue);
});
