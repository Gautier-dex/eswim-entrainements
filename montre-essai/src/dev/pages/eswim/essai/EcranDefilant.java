package dev.pages.eswim.essai;

import android.content.Context;
import android.view.MotionEvent;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import java.util.function.IntSupplier;

/** Une liste qui suit le cadran : la lunette la fait défiler, et chaque élément rapetisse près des bords. */
final class EcranDefilant extends ScrollView {
    final LinearLayout page;
    /** les cartes s'arrêtent au milieu du cadran, là où il est le plus large */
    boolean aimant;
    /** où commencer, demandé une fois les cartes posées et avant le premier dessin */
    IntSupplier depart;
    private final Runnable centrer = this::centrer;
    private boolean doigt;

    EcranDefilant(Context c, float haut, float bas) {
        super(c);
        page = new LinearLayout(c);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(0, Math.round(haut * Dessin.u), 0, Math.round(bas * Dessin.u));
        addView(page);
        setVerticalScrollBarEnabled(false);
        setFocusable(true);
        setFocusableInTouchMode(true);
        requestFocus();
        getViewTreeObserver().addOnPreDrawListener(() -> {
            courber();
            return true;
        });
    }

    @Override protected void onLayout(boolean change, int g, int h, int d, int b) {
        super.onLayout(change, g, h, d, b);
        if (depart != null) scrollTo(0, depart.getAsInt());
        depart = null;
    }

    @Override protected void onScrollChanged(int x, int y, int ax, int ay) {
        super.onScrollChanged(x, y, ax, ay);
        attendre();
    }

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        doigt = e.getActionMasked() != MotionEvent.ACTION_UP && e.getActionMasked() != MotionEvent.ACTION_CANCEL;
        attendre();
        return super.dispatchTouchEvent(e);
    }

    private void centrer() {
        int milieu = getScrollY() + getHeight() / 2, mieux = -1, y = 0;
        for (int i = 1; i < page.getChildCount(); i++) {
            View v = page.getChildAt(i);
            int c = (v.getTop() + v.getBottom()) / 2;
            if (mieux < 0 || Math.abs(c - milieu) < mieux) {
                mieux = Math.abs(c - milieu);
                y = c - getHeight() / 2;
            }
        }
        if (getScrollY() > 20 * Dessin.u && mieux > 2) smoothScrollTo(0, y);
    }

    private void attendre() {
        removeCallbacks(centrer);
        if (aimant && !doigt) postDelayed(centrer, 140);
    }

    private void courber() {
        float h = getHeight();
        for (int i = 0; i < page.getChildCount(); i++) {
            View v = page.getChildAt(i);
            float haut = v.getTop() - getScrollY(), bas = haut + v.getHeight();
            float d = Math.abs((haut + bas) / 2 - h / 2) / (h / 2);
            float t = Math.max(0, Math.min(1, (d - 0.48f) / 0.75f));
            v.setPivotX(v.getWidth() / 2f);
            v.setPivotY(haut + bas > h ? 0 : v.getHeight());
            v.setScaleX(1 - 0.3f * t);
            v.setScaleY(1 - 0.3f * t);
            v.setAlpha(1 - 0.6f * t);
        }
    }
}
