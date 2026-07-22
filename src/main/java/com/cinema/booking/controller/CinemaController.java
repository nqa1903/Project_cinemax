package com.cinema.booking.controller;

import com.cinema.booking.dto.MessageResponse;
import com.cinema.booking.entity.Cinema;
import com.cinema.booking.repository.CinemaRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api")
public class CinemaController {

    @Autowired
    private CinemaRepository cinemaRepository;

    // ─── Public ────────────────────────────────────────────────────────────────

    @GetMapping("/public/cinemas")
    public ResponseEntity<List<Cinema>> getAllCinemas() {
        return ResponseEntity.ok(cinemaRepository.findAll());
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    @PostMapping("/admin/cinemas")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> createCinema(@Valid @RequestBody CinemaRequest request) {
        try {
            // Check duplicate cinema name
            boolean exists = cinemaRepository.findAll().stream()
                    .anyMatch(c -> c.getName().equalsIgnoreCase(request.getName().trim()));
            if (exists) {
                return ResponseEntity.badRequest()
                        .body(new MessageResponse("Tên rạp đã tồn tại trong hệ thống"));
            }

            Cinema cinema = Cinema.builder()
                    .name(request.getName().trim())
                    .address(request.getAddress().trim())
                    .description(request.getDescription() != null ? request.getDescription().trim() : null)
                    .build();

            return ResponseEntity.ok(cinemaRepository.save(cinema));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @DeleteMapping("/admin/cinemas/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> deleteCinema(@PathVariable Long id) {
        return cinemaRepository.findById(id).map(cinema -> {
            cinemaRepository.delete(cinema);
            return ResponseEntity.ok(new MessageResponse("Xóa rạp thành công"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // ─── Inner DTO ─────────────────────────────────────────────────────────────

    @Getter
    @Setter
    public static class CinemaRequest {
        @NotBlank(message = "Tên rạp không được để trống")
        @Size(min = 2, max = 100, message = "Tên rạp phải từ 2 đến 100 ký tự")
        private String name;

        @NotBlank(message = "Địa chỉ không được để trống")
        @Size(max = 255, message = "Địa chỉ không được vượt quá 255 ký tự")
        private String address;

        @Size(max = 500, message = "Mô tả không được vượt quá 500 ký tự")
        private String description;
    }
}
