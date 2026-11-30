export const greekNames={
 'α':'alpha','β':'beta','γ':'gamma','δ':'delta','ε':'epsilon','ζ':'zeta',
 'η':'eta','θ':'theta','ι':'iota','κ':'kappa','λ':'lambda','μ':'mu',
 'ν':'nu','ξ':'xi','ο':'omicron','ρ':'rho','σ':'sigma','τ':'tau',
 'υ':'upsilon','φ':'phi','χ':'chi','ψ':'psi','ω':'omega'
};
// These capitals have distinct mathematical glyphs; the others resemble Latin
// letters and are not offered as separate keys in the compact layout.
export const capitalGreekNames={
 'Γ':'Gamma','Δ':'Delta','Θ':'Theta','Λ':'Lambda','Ξ':'Xi',
 'Π':'Pi','Σ':'Sigma','Φ':'Phi','Ψ':'Psi','Ω':'Omega'
};
export const mathJsonGreek={
 ...Object.fromEntries(Object.entries(greekNames).map(([symbol,name])=>[name,symbol])),
 ...Object.fromEntries(Object.entries(capitalGreekNames).map(([symbol,name])=>[name==='Pi'?'CapitalPi':name,symbol])),
 EulerGamma:'γ',Zeta:'ζ'
};
