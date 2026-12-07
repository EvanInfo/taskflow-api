// Hache avec bcrypt les mots de passe encore stockés en clair (comptes créés avant le TP6).
// Les mots de passe déjà hachés ne sont pas touchés : on peut relancer le script sans risque.
// Lancer depuis taskflow-api : node scripts/hacher-mots-de-passe.js
const bcrypt = require('bcrypt');
const pool = require('../db');

// forme d'un hash bcrypt : $2b$10$ suivi de 53 caractères
const REGEX_BCRYPT = /^\$2[aby]\$\d{2}\$.{53}$/;

async function main() {
  const [utilisateurs] = await pool.execute('SELECT id, email, mot_de_passe FROM utilisateurs');
  let nb = 0;

  for (const u of utilisateurs) {
    if (REGEX_BCRYPT.test(u.mot_de_passe)) continue;
    const hash = await bcrypt.hash(u.mot_de_passe, 10);
    await pool.execute('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [hash, u.id]);
    console.log(`${u.email} : mot de passe haché`);
    nb++;
  }

  console.log(`${nb} mot(s) de passe haché(s), ${utilisateurs.length - nb} déjà haché(s).`);

  const [restants] = await pool.execute('SELECT mot_de_passe FROM utilisateurs');
  const enClair = restants.filter((u) => !REGEX_BCRYPT.test(u.mot_de_passe)).length;
  console.log(enClair === 0 ? 'Vérification : aucun mot de passe en clair.' : `Attention : ${enClair} mot(s) de passe encore en clair.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
