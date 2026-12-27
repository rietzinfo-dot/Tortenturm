// Vermittlungsserver (TURN) für Video und Ton: springt ein, wenn zwei Netze keine direkte Verbindung erlauben (oft im Mobilfunk).
// Der Schlüssel gilt nur fürs Weiterleiten (500 MB im Monat, danach Pause) und lässt sich im Metered-Konto jederzeit löschen. Leere Liste = nur direkter Weg
export const RELAIS = [{
  urls: ['turn:global.relay.metered.ca:80', 'turn:global.relay.metered.ca:80?transport=tcp', 'turns:global.relay.metered.ca:443?transport=tcp'],
  username: '88f3610a8a04da824b562d05', credential: 'lQrj4PeVho2hR2Tc',
}];
