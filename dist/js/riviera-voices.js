// Personnages et organisations fictifs. Les quêtes portent sur les habitants,
// les pressions du gang et les conséquences du trafic, pas sur son fonctionnement.
const line=(who,...texts)=>({t:'talk',lines:texts.map(t=>[who,t])});
const at=(spot,obj)=>({t:'go',at:spot,r:6,obj});
const pay=(money,txt)=>({t:'pay',money,txt});
const choice=(id,who,q,a,b)=>({t:'choice',who,q,key:id,opts:[{txt:'Protéger le témoin',v:'discret',lines:[[who,a]]},{txt:'Donner l’alerte publiquement',v:'public',lines:[[who,b]]}]});
export const RIVIERA_VOICES={
 montreux:{patch:{id:'qa_mx1',title:'Le rappel de minuit',who:'Milo, musicien',steps:[
  line('Milo, musicien','Depuis qu’un gang revend de la drogue à la sortie des concerts, des gens ont peur de parler. J’ai rangé ma dernière partition au marché. Le verso porte les noms des témoins, pas ceux des vendeurs.'),
  at('marche','Rejoins le marché pour retrouver la partition de Milo'),
  line('Milo, musicien','Garde les noms hors de vue. C’est le témoignage qui doit compter.'),
  choice('voix_mx_milo','Milo, musicien','On en fait quoi ?','Je parlerai en privé. Merci de ne pas mettre les autres en danger.','Je donnerai l’alerte sans citer une seule personne.'),
  pay(410,'Le concert peut reprendre.')
 ]},newQuest:{id:'voix_mx1',title:'Le silence des loges',giver:'grand_rue',who:'Nora, régisseuse',steps:[
  line('Nora, régisseuse','Quelqu’un exige qu’on se taise sur ce qui arrive à la sortie des concerts. Les jeunes du quartier ont besoin d’un autre endroit où se retrouver.'),
  at('debarcadere','Retrouve le collectif au bord du lac'),
  line('Collectif du quai','On garde le local ouvert ce soir. Les familles sauront où nous trouver.'),
  pay(360,'Le collectif a un lieu pour accueillir les jeunes.')
 ]},people:[['Amine, disquaire','grand_rue','On laisse quelques vinyles à écouter sur place. Pas besoin d’acheter.'],['Lina, bénévole','debarcadere','Les soirées au bord du lac sont plus agréables quand personne n’a peur de rentrer seul.']]},
 vevey:{patch:{id:'qa_ve1',title:'Un témoin sur le quai',who:'Le gardien du quai',steps:[
  line('Le gardien du quai','Ce n’est pas ma canne qui a disparu. C’est le banc où un témoin attendait le matin. Depuis les pressions du gang, il évite le quai.'),
  at('rue_du_lac','Retrouve le témoin dans la Rue du Lac'),
  line('Le témoin','J’ai vu ce que le trafic a fait aux gens du quartier. Je peux en parler, si on ne donne pas mon nom.'),
  choice('voix_ve_quai','Le témoin','Tu me promets quoi ?','Alors je viendrai témoigner, à l’abri des regards.','D’accord pour donner l’alerte. Laisse-moi hors du récit public.'),
  pay(390,'Le quai n’est plus livré au silence.')
 ]},newQuest:{id:'voix_ve1',title:'Les volets fermés',giver:'grand_place',who:'Clara, fleuriste',steps:[
  line('Clara, fleuriste','Trois collègues ont fermé plus tôt depuis les menaces du gang. On va rouvrir ensemble, mais d’abord j’aimerais savoir si la plus jeune va bien.'),
  at('rue_du_lac','Prends des nouvelles de la commerçante'),
  line('La commerçante','Dis à Clara que je serai là demain. On fera fleurir la place à nouveau.'),
  pay(365,'Les commerçants se serrent les coudes.')
 ]},people:[['Noé, libraire','rue_du_lac','J’ai mis un carton de livres à échanger dehors. Le quartier l’a déjà rempli deux fois.'],['Salomé, commerçante','grand_place','À la fermeture, on se retrouve tous sur la place. On n’est pas obligés de rentrer chacun dans son coin.']]},
 villeneuve:{patch:{id:'qa_vi2',title:'Le carnet du pêcheur',who:'Un vieux pêcheur',steps:[
  line('Un vieux pêcheur','Les Loups utilisent le nom de nos pêcheurs pour faire peur. J’ai noté les menaces que j’ai reçues. Pas question que ça touche les habitants.'),
  at('grand_rue','Retrouve le représentant des commerçants dans le bourg'),
  choice('voix_vi_peche','Le représentant','Le carnet restera à l’abri. Et après ?','On transmettra les témoignages sans révéler l’auteur.','On parlera des menaces sur la place, sans nommer le pêcheur.'),
  pay(420,'Le témoignage est entendu.')
 ]},newQuest:{id:'voix_vi1',title:'Le banc des pêcheurs',giver:'port',who:'Ilyas, pêcheur',steps:[
  line('Ilyas, pêcheur','La moitié des habitués ne vient plus au port depuis les intimidations des Loups. Il faut leur donner une raison de revenir.'),
  at('hotel_de_ville','Rejoins le comité du bourg'),
  line('Comité du bourg','Demain, on remet les tables dehors. Pas de démonstration de force. Juste les habitants.'),
  pay(320,'Le port redevient un lieu de rencontre.')
 ]},people:[['Lucie, boulangère','grand_rue','La première fournée part tôt. Après, je laisse les invendus aux voisins.'],['Idris, retraité','port','J’ai appris à pêcher ici. Je préfère voir les bancs pleins que les rues désertes.']]},
};
export function installRivieraVoices(quests){
 for(const [city,config]of Object.entries(RIVIERA_VOICES)){
   const list=quests[city]; if(!list)continue;
   const old=list.find(q=>q.id===config.patch.id);if(old)Object.assign(old,config.patch);
   if(!list.some(q=>q.id===config.newQuest.id))list.push(config.newQuest);
 }
}
