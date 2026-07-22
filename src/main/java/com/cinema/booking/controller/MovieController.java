package com.cinema.booking.controller;

import com.cinema.booking.dto.MessageResponse;
import com.cinema.booking.dto.MovieRequest;
import com.cinema.booking.entity.Movie;
import com.cinema.booking.service.MovieService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api")
public class MovieController {

    @Autowired
    private MovieService movieService;

    // ─── Public APIs ─────────────────────────────────────────────────────────

    @GetMapping("/public/movies")
    public ResponseEntity<List<Movie>> getAllMovies() {
        return ResponseEntity.ok(movieService.getAllMovies());
    }

    @GetMapping("/public/movies/{id}")
    public ResponseEntity<Movie> getMovieById(@PathVariable Long id) {
        return movieService.getMovieById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // ─── Admin APIs ───────────────────────────────────────────────────────────

    @PostMapping("/admin/movies")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> createMovie(@Valid @RequestBody MovieRequest request) {
        try {
            Movie movie = buildMovieFromRequest(new Movie(), request);
            return ResponseEntity.ok(movieService.saveMovie(movie));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @PutMapping("/admin/movies/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> updateMovie(@PathVariable Long id,
                                          @Valid @RequestBody MovieRequest request) {
        return movieService.getMovieById(id).map(movie -> {
            try {
                buildMovieFromRequest(movie, request);
                return ResponseEntity.ok(movieService.saveMovie(movie));
            } catch (Exception e) {
                return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
            }
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/admin/movies/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> deleteMovie(@PathVariable Long id) {
        return movieService.getMovieById(id).map(movie -> {
            movieService.deleteMovie(id);
            return ResponseEntity.ok(new MessageResponse("Xóa phim thành công"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // ─── Helper ──────────────────────────────────────────────────────────────

    private Movie buildMovieFromRequest(Movie movie, MovieRequest request) {
        movie.setTitle(request.getTitle());
        movie.setDescription(request.getDescription());
        movie.setDurationMinutes(request.getDurationMinutes());
        movie.setPosterUrl(request.getPosterUrl());
        movie.setTrailerUrl(request.getTrailerUrl());
        if (request.getReleaseDate() != null && !request.getReleaseDate().isBlank()) {
            movie.setReleaseDate(LocalDate.parse(request.getReleaseDate()));
        }
        return movie;
    }
}
