package dev.pages.eswim.essai;

import android.app.job.JobParameters;
import android.app.job.JobService;
import java.io.IOException;

/** Toutes les trois heures, s'il y a Internet : les nouveaux favoris sont déjà là quand on arrive au bassin. */
public class MiseAJour extends JobService {
    @Override public boolean onStartJob(JobParameters p) {
        Liaison.FIL.execute(() -> {
            boolean rate = false;
            try {
                Liaison.demander(getApplicationContext());
            } catch (IOException e) {
                rate = true;
            }
            jobFinished(p, rate);
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) {
        return true;
    }
}
