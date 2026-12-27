import Toybox.Application.Storage;
import Toybox.Communications;
import Toybox.Lang;

//! Ce que la montre demande au site. Tout passe par l'appli Garmin Connect du téléphone.
module Site {
    //! Le secret de cette montre, reçu avec son premier code.
    function entetes() as Dictionary {
        var jeton = Storage.getValue("jeton");
        return jeton instanceof String ? { "Authorization" => "Bearer " + jeton } : {};
    }

    //! Un code à taper une fois sur le site.
    function demanderCode(retour as Method(code as Number, recu as Dictionary or String or Null) as Void) as Void {
        var entetes = entetes();
        entetes.put("Content-Type", Communications.REQUEST_CONTENT_TYPE_JSON);
        Communications.makeWebRequest(SITE + "/api/montre", {}, {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => entetes,
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, retour);
    }

    //! Les favoris (numéro, titre, mètres), seulement s'ils ont changé.
    function demanderListe(retour as Method(code as Number, recu as Dictionary or String or Null) as Void) as Void {
        var version = Storage.getValue("version");
        Communications.makeWebRequest(SITE + "/api/montre/garmin", { "version" => version instanceof String ? version : "" }, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :headers => entetes(),
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, retour);
    }

    //! Le fichier d'entraînement d'une séance : la montre le range elle-même avec ses entraînements.
    function telecharger(id as String, bassin as Number, partie as Number, retour as Method) as Void {
        Communications.makeWebRequest(SITE + "/api/montre/garmin/seance.fit", { "id" => id, "bassin" => bassin, "partie" => partie }, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :headers => entetes(),
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_FIT
        }, retour);
    }

    //! Pourquoi ça n'a pas marché, en mots simples.
    function raison(code as Number) as String {
        if (code == Communications.BLE_CONNECTION_UNAVAILABLE) {
            return "Le téléphone n'est pas relié. Ouvre Garmin Connect dessus.";
        }
        if (code == Communications.BLE_HOST_TIMEOUT || code == Communications.BLE_SERVER_TIMEOUT || code == Communications.NETWORK_REQUEST_TIMED_OUT) {
            return "Le site ne répond pas. Le téléphone a-t-il Internet ?";
        }
        if (code == Communications.STORAGE_FULL) {
            return "La montre est pleine. Efface un ancien entraînement.";
        }
        if (code == 401) {
            return "La montre n'est plus reliée. Choisis « Relier un téléphone ».";
        }
        if (code == 404) {
            return "Cette séance n'est plus dans tes favoris.";
        }
        if (code == 429) {
            return "Trop d'essais. Attends un quart d'heure.";
        }
        return "Réessaie dans un instant (erreur " + code + ").";
    }
}
